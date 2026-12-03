import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  Folder,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Share2,
  Shield,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react'
import { ProgressBar } from '../components/ui/Feedback'
import Logo from '../components/ui/Logo'
import useAuth from '../hooks/useAuth'
import { cn, formatBytes, initials, percent } from '../utils/format'

const USER_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/files', label: 'My Files', icon: Folder },
  { to: '/shared-with-me', label: 'Shared With Me', icon: Users },
  { to: '/shared-by-me', label: 'Shared By Me', icon: Share2 },
  { to: '/trash', label: 'Trash', icon: Trash2 },
  { to: '/profile', label: 'Profile & Settings', icon: User },
]

const ADMIN_LINKS = [
  { to: '/admin', label: 'Admin Dashboard', icon: Shield, end: true },
  { to: '/admin/users', label: 'User Management', icon: Activity },
  { to: '/admin/settings', label: 'Upload Settings', icon: Settings },
]

function NavItem({ to, label, icon: Icon, end, onNavigate }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150',
          isActive
            ? 'bg-white/10 text-white shadow-[inset_3px_0_0_0_#38BDF8]'
            : 'text-slate-300 hover:bg-white/5 hover:text-white',
        )
      }
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      {label}
    </NavLink>
  )
}

function Sidebar({ onNavigate }) {
  const { user, isAdmin } = useAuth()
  const used = percent(user.storage_used_bytes, user.storage_quota_bytes)

  return (
    <div className="flex h-full flex-col bg-navy-900">
      <div className="px-5 py-5">
        <Link to="/dashboard" onClick={onNavigate} aria-label="CloudVault dashboard" className="inline-block rounded-lg">
          <Logo tone="light" />
        </Link>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4" aria-label="Main">
        <div className="space-y-1">
          {USER_LINKS.map((link) => (
            <NavItem key={link.to} {...link} onNavigate={onNavigate} />
          ))}
        </div>
        {isAdmin && (
          <div>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Administration
            </p>
            <div className="space-y-1">
              {ADMIN_LINKS.map((link) => (
                <NavItem key={link.to} {...link} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
          <span>Storage</span>
          <span>{used}% used</span>
        </div>
        <ProgressBar
          value={used}
          tone={used >= 90 ? 'red' : 'sky'}
          label="Storage used"
          track="bg-white/15"
        />
        <p className="mt-2 text-xs text-slate-300">
          {formatBytes(user.storage_used_bytes)} of {formatBytes(user.storage_quota_bytes)}
        </p>
      </div>
    </div>
  )
}

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // Close the mobile menu whenever the page changes.
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen lg:pl-64">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-blue-700 focus:shadow-raised"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile sidebar (drawer) */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-navy-950/60"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative h-full w-72 max-w-[85vw] shadow-raised">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-4 flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="hidden lg:block" />

        <div className="flex items-center gap-2">
          <Link
            to="/profile"
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-100"
            aria-label="Open your profile"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">
              {initials(user.full_name)}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block max-w-[160px] truncate text-sm font-semibold text-slate-900">
                {user.full_name}
              </span>
              <span className="block text-xs capitalize text-slate-600">{user.role}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Log out</span>
            <span className="sr-only sm:hidden">Log out</span>
          </button>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-content px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        <Outlet />
      </main>
    </div>
  )
}
