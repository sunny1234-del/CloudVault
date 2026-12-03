from tests.conftest import API, make_client, upload


def test_normal_user_is_blocked_from_admin_routes(client, alice):
    for path in ("/admin/stats", "/admin/users", "/admin/activity", "/admin/settings"):
        response = client.get(f"{API}{path}", headers=alice)
        assert response.status_code == 403, path
        assert response.json()["code"] == "ADMIN_REQUIRED"


def test_admin_stats_and_user_list(client, alice, admin):
    upload(client, alice, "notes.txt", b"12345")
    stats = client.get(f"{API}/admin/stats", headers=admin).json()
    assert stats["total_users"] == 2
    assert stats["total_files"] == 1
    assert stats["total_storage_used_bytes"] == 5

    users = client.get(f"{API}/admin/users", headers=admin, params={"search": "alice"}).json()
    assert users["total"] == 1
    assert users["items"][0]["file_count"] == 1


def test_deactivated_user_is_locked_out_immediately(client, alice, admin):
    alice_id = client.get(f"{API}/users/me", headers=alice).json()["id"]
    response = client.patch(
        f"{API}/admin/users/{alice_id}", headers=admin, json={"is_active": False}
    )
    assert response.status_code == 200
    assert response.json()["is_active"] is False

    # The still-unexpired access token stops working at once.
    assert client.get(f"{API}/users/me", headers=alice).status_code == 401
    assert client.post(f"{API}/auth/refresh").status_code == 401
    login = make_client().post(
        f"{API}/auth/login", json={"email": "alice@example.com", "password": "Password123"}
    )
    assert login.status_code == 403


def test_admin_cannot_deactivate_or_demote_self(client, admin):
    admin_id = client.get(f"{API}/users/me", headers=admin).json()["id"]
    for change in ({"is_active": False}, {"role": "user"}):
        response = client.patch(f"{API}/admin/users/{admin_id}", headers=admin, json=change)
        assert response.status_code == 400


def test_admin_can_change_quota_and_upload_rules(client, alice, admin):
    alice_id = client.get(f"{API}/users/me", headers=alice).json()["id"]
    client.patch(f"{API}/admin/users/{alice_id}", headers=admin, json={"storage_quota_mb": 1})
    too_big = upload(client, alice, "big.bin", b"x" * (1024 * 1024 + 1))
    assert too_big.status_code == 413

    updated = client.put(
        f"{API}/admin/settings",
        headers=admin,
        json={
            "max_upload_size_mb": 2,
            "default_user_quota_mb": 100,
            "blocked_extensions": [".TXT", "exe"],
            "allowed_extensions": [],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["blocked_extensions"] == ["exe", "txt"]
    # The new rule applies to the very next upload, with no restart.
    assert upload(client, alice, "notes.txt", b"x").status_code == 400


def test_activity_log_records_actions(client, alice, admin):
    upload(client, alice, "notes.txt", b"x")
    activity = client.get(f"{API}/admin/activity", headers=admin, params={"action": "file."}).json()
    assert activity["total"] >= 1
    assert activity["items"][0]["action"] == "file.upload"
    assert activity["items"][0]["user_email"] == "alice@example.com"
