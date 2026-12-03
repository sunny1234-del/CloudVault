from tests.conftest import API, make_client, register


def test_health(client):
    response = client.get(f"{API}/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_login_and_me(client):
    headers = register(client, "alice@example.com", "Alice")
    me = client.get(f"{API}/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alice@example.com"
    assert me.json()["role"] == "user"

    login = make_client().post(
        f"{API}/auth/login", json={"email": "ALICE@example.com", "password": "Password123"}
    )
    assert login.status_code == 200
    assert "access_token" in login.json()


def test_register_rejects_duplicate_email_and_weak_password(client):
    register(client, "alice@example.com")
    duplicate = client.post(
        f"{API}/auth/register",
        json={"full_name": "Alice", "email": "alice@example.com", "password": "Password123"},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "EMAIL_TAKEN"

    weak = client.post(
        f"{API}/auth/register",
        json={"full_name": "Weak", "email": "weak@example.com", "password": "short"},
    )
    assert weak.status_code == 422
    assert weak.json()["code"] == "VALIDATION_ERROR"


def test_login_with_wrong_password_gives_generic_error(client):
    register(client, "alice@example.com")
    wrong = client.post(
        f"{API}/auth/login", json={"email": "alice@example.com", "password": "WrongPass1"}
    )
    unknown = client.post(
        f"{API}/auth/login", json={"email": "nobody@example.com", "password": "WrongPass1"}
    )
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["detail"] == unknown.json()["detail"]


def test_protected_route_requires_token(client):
    assert client.get(f"{API}/users/me").status_code == 401
    bad = client.get(f"{API}/users/me", headers={"Authorization": "Bearer not-a-token"})
    assert bad.status_code == 401


def test_refresh_rotates_token_and_logout_ends_session(client):
    register(client, "alice@example.com")
    first_cookie = client.cookies.get("cv_refresh")
    assert first_cookie

    refreshed = client.post(f"{API}/auth/refresh")
    assert refreshed.status_code == 200
    assert client.cookies.get("cv_refresh") != first_cookie

    assert client.post(f"{API}/auth/logout").status_code == 200
    assert client.post(f"{API}/auth/refresh").status_code == 401


def test_refresh_without_cookie_fails(client):
    assert client.post(f"{API}/auth/refresh").status_code == 401


def test_change_password(client):
    headers = register(client, "alice@example.com")
    wrong = client.post(
        f"{API}/users/me/change-password",
        headers=headers,
        json={"current_password": "Nope12345", "new_password": "NewPassword1"},
    )
    assert wrong.status_code == 400

    changed = client.post(
        f"{API}/users/me/change-password",
        headers=headers,
        json={"current_password": "Password123", "new_password": "NewPassword1"},
    )
    assert changed.status_code == 200

    old = make_client().post(
        f"{API}/auth/login", json={"email": "alice@example.com", "password": "Password123"}
    )
    new = make_client().post(
        f"{API}/auth/login", json={"email": "alice@example.com", "password": "NewPassword1"}
    )
    assert old.status_code == 401
    assert new.status_code == 200


def test_forgot_password_never_reveals_accounts(client):
    register(client, "alice@example.com")
    known = client.post(f"{API}/auth/forgot-password", json={"email": "alice@example.com"})
    unknown = client.post(f"{API}/auth/forgot-password", json={"email": "ghost@example.com"})
    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()

    bad_token = client.post(
        f"{API}/auth/reset-password", json={"token": "invalid", "new_password": "NewPassword1"}
    )
    assert bad_token.status_code == 400
