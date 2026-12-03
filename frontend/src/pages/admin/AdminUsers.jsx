import { useCallback, useEffect, useState } from "react";
import {
  HardDrive,
  Search,
  Shield,
  User,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import ActionMenu from "../../components/ui/ActionMenu";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import {
  Alert,
  Badge,
  EmptyState,
  ErrorState,
  PageHeader,
  ProgressBar,
} from "../../components/ui/Feedback";
import Input from "../../components/ui/Input";
import Modal from "../../components/ui/Modal";
import { SectionLoader } from "../../components/ui/Spinner";
import useAuth from "../../hooks/useAuth";
import useDebounce from "../../hooks/useDebounce";
import usePageTitle from "../../hooks/usePageTitle";
import useToast from "../../hooks/useToast";
import * as adminService from "../../services/adminService";
import {
  formatBytes,
  formatDate,
  getErrorMessage,
  initials,
  percent,
} from "../../utils/format";

const MB = 1024 * 1024;
const PAGE_SIZE = 10;
const GRID =
  "lg:grid-cols-[minmax(0,1.6fr)_90px_110px_minmax(0,1fr)_70px_110px_40px]";

function QuotaModal({ user, onClose, onSaved }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setValue(String(Math.round(user.storage_quota_bytes / MB)));
      setError("");
    }
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();
    const quota = Number(value);
    if (!Number.isInteger(quota) || quota < 0) {
      setError("Enter a whole number of megabytes, 0 or more.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await adminService.updateUser(user.id, { storage_quota_mb: quota });
      onSaved(
        `Storage quota for ${user.email} set to ${formatBytes(quota * MB)}.`,
      );
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={Boolean(user)}
      onClose={onClose}
      title="Change storage quota"
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <p className="text-sm leading-6 text-slate-700">
          {user?.full_name} currently uses{" "}
          {formatBytes(user?.storage_used_bytes || 0)}.
        </p>
        <Input
          label="Quota in megabytes (MB)"
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          hint="1024 MB = 1 GB. A quota below current usage blocks new uploads."
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Save quota
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminUsers() {
  usePageTitle("User Management");
  const toast = useToast();
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [quotaUser, setQuotaUser] = useState(null);
  // confirm: { user, changes, title, message, label, danger, success }
  const [confirm, setConfirm] = useState(null);

  const debouncedSearch = useDebounce(search.trim());

  const load = useCallback(async () => {
    setError("");
    try {
      setData(
        await adminService.getUsers({
          search: debouncedSearch,
          status,
          role,
          page,
          page_size: PAGE_SIZE,
        }),
      );
    } catch (err) {
      setError(getErrorMessage(err, "Users could not be loaded."));
    }
  }, [debouncedSearch, status, role, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, role]);

  async function applyConfirmed() {
    try {
      await adminService.updateUser(confirm.user.id, confirm.changes);
      toast.success(confirm.success);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
    await load();
  }

  function menuFor(user) {
    const isSelf = user.id === currentUser.id;
    return [
      {
        label: "Change storage quota",
        icon: HardDrive,
        onClick: () => setQuotaUser(user),
      },
      {
        label: "Deactivate account",
        icon: UserX,
        danger: true,
        hidden: isSelf || !user.is_active,
        onClick: () =>
          setConfirm({
            user,
            changes: { is_active: false },
            title: "Deactivate this account?",
            message: `${user.email} is logged out immediately and cannot log in until reactivated. Their files are kept.`,
            label: "Deactivate",
            danger: true,
            success: `${user.email} was deactivated.`,
          }),
      },
      {
        label: "Activate account",
        icon: UserCheck,
        hidden: isSelf || user.is_active,
        onClick: () =>
          setConfirm({
            user,
            changes: { is_active: true },
            title: "Activate this account?",
            message: `${user.email} will be able to log in again.`,
            label: "Activate",
            success: `${user.email} was activated.`,
          }),
      },
      {
        label: "Make admin",
        icon: Shield,
        hidden: isSelf || user.role === "admin",
        onClick: () =>
          setConfirm({
            user,
            changes: { role: "admin" },
            title: "Give admin access?",
            message: `${user.email} will be able to manage all users, quotas and upload settings.`,
            label: "Make admin",
            success: `${user.email} is now an admin.`,
          }),
      },
      {
        label: "Remove admin access",
        icon: User,
        hidden: isSelf || user.role !== "admin",
        onClick: () =>
          setConfirm({
            user,
            changes: { role: "user" },
            title: "Remove admin access?",
            message: `${user.email} becomes a normal user.`,
            label: "Remove admin access",
            danger: true,
            success: `${user.email} is now a normal user.`,
          }),
      },
    ];
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        title="User Management"
        description="Search accounts, activate or deactivate them, and set storage quotas."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            aria-label="Search users by name or email"
            className="input h-11 pl-9"
          />
        </div>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter by status"
          className="input h-11 py-0 sm:w-40"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
        <select
          value={role}
          onChange={(event) => setRole(event.target.value)}
          aria-label="Filter by role"
          className="input h-11 py-0 sm:w-36"
        >
          <option value="">All roles</option>
          <option value="user">Users</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {error ? (
        <div className="card">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : !data ? (
        <SectionLoader label="Loading users" />
      ) : data.items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title="No users match"
            message="Change the search or the filters."
          />
        </div>
      ) : (
        <div className="card">
          <div
            className={`hidden border-b border-slate-200 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600 lg:grid lg:items-center lg:gap-4 ${GRID}`}
            aria-hidden="true"
          >
            <span>User</span>
            <span>Role</span>
            <span>Status</span>
            <span>Storage</span>
            <span>Files</span>
            <span>Joined</span>
            <span />
          </div>
          <ul className="divide-y divide-slate-100">
            {data.items.map((user) => {
              const used = percent(
                user.storage_used_bytes,
                user.storage_quota_bytes,
              );
              return (
                <li
                  key={user.id}
                  className={`grid grid-cols-[minmax(0,1fr)_40px] items-center gap-x-3 gap-y-2 px-4 py-3 lg:gap-4 ${GRID}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-100 text-xs font-semibold text-navy-800">
                      {initials(user.full_name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {user.full_name}
                        {user.id === currentUser.id && (
                          <span className="text-slate-500"> (you)</span>
                        )}
                      </p>
                      <p className="truncate text-xs text-slate-600">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end lg:hidden">
                    <ActionMenu
                      items={menuFor(user)}
                      label={`Actions for ${user.email}`}
                    />
                  </div>

                  <div className="col-span-2 flex flex-wrap items-center gap-2 lg:contents">
                    <span>
                      <Badge tone={user.role === "admin" ? "navy" : "neutral"}>
                        {user.role === "admin" ? "Admin" : "User"}
                      </Badge>
                    </span>
                    <span>
                      <Badge
                        tone={
                          !user.is_active
                            ? "red"
                            : !user.is_verified
                              ? "neutral"
                              : "green"
                        }
                      >
                        {!user.is_active
                          ? "Deactivated"
                          : !user.is_verified
                            ? "Pending Verification"
                            : "Active"}
                      </Badge>
                    </span>
                    <div className="min-w-[140px] flex-1 lg:min-w-0">
                      <p className="text-xs text-slate-700">
                        {formatBytes(user.storage_used_bytes)} of{" "}
                        {formatBytes(user.storage_quota_bytes)}
                      </p>
                      <ProgressBar
                        className="mt-1"
                        value={used}
                        tone={used >= 90 ? "red" : "blue"}
                        label={`Storage used by ${user.email}`}
                      />
                    </div>
                    <span className="text-sm text-slate-700">
                      {user.file_count}
                      <span className="lg:hidden"> files</span>
                    </span>
                    <span className="text-sm text-slate-600">
                      {formatDate(user.created_at)}
                    </span>
                  </div>

                  <div className="hidden justify-end lg:flex">
                    <ActionMenu
                      items={menuFor(user)}
                      label={`Actions for ${user.email}`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
            <p className="text-sm text-slate-600">
              {data.total} {data.total === 1 ? "user" : "users"} · Page {page}{" "}
              of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      <QuotaModal
        user={quotaUser}
        onClose={() => setQuotaUser(null)}
        onSaved={(message) => {
          toast.success(message);
          load();
        }}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={applyConfirmed}
        title={confirm?.title || ""}
        message={confirm?.message || ""}
        confirmLabel={confirm?.label || "Confirm"}
        danger={Boolean(confirm?.danger)}
      />
    </>
  );
}
