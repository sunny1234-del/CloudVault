from tests.conftest import API, upload


def _share(client, headers, file_id, email, permission="viewer"):
    return client.post(
        f"{API}/files/{file_id}/shares",
        headers=headers,
        json={"email": email, "permission": permission},
    )


def test_viewer_can_download_but_not_rename(client, alice, bob):
    file_id = upload(client, alice, "notes.txt", b"secret").json()["uploaded"][0]["id"]
    assert _share(client, alice, file_id, "bob@example.com").status_code == 201

    with_me = client.get(f"{API}/shares/with-me", headers=bob).json()
    assert [item["file"]["name"] for item in with_me] == ["notes.txt"]
    assert with_me[0]["permission"] == "viewer"

    assert client.get(f"{API}/files/{file_id}/download", headers=bob).content == b"secret"

    rename = client.patch(f"{API}/files/{file_id}", headers=bob, json={"name": "hacked.txt"})
    assert rename.status_code == 403
    assert rename.json()["code"] == "EDIT_NOT_ALLOWED"


def test_editor_can_rename_but_not_delete_move_or_reshare(client, alice, bob):
    file_id = upload(client, alice, "draft.txt").json()["uploaded"][0]["id"]
    _share(client, alice, file_id, "bob@example.com", "editor")

    rename = client.patch(f"{API}/files/{file_id}", headers=bob, json={"name": "final.txt"})
    assert rename.status_code == 200
    assert rename.json()["name"] == "final.txt"

    assert client.delete(f"{API}/files/{file_id}", headers=bob).status_code == 403
    assert (
        client.patch(f"{API}/files/{file_id}", headers=bob, json={"folder_id": None}).status_code
        == 403
    )
    assert _share(client, bob, file_id, "alice@example.com").status_code == 403


def test_revoke_removes_access(client, alice, bob):
    file_id = upload(client, alice).json()["uploaded"][0]["id"]
    share_id = _share(client, alice, file_id, "bob@example.com").json()["id"]
    assert client.get(f"{API}/files/{file_id}", headers=bob).status_code == 200

    by_me = client.get(f"{API}/shares/by-me", headers=alice).json()
    assert by_me[0]["shares"][0]["user"]["email"] == "bob@example.com"

    assert client.delete(f"{API}/shares/{share_id}", headers=alice).status_code == 204
    assert client.get(f"{API}/files/{file_id}", headers=bob).status_code == 404
    assert client.get(f"{API}/shares/with-me", headers=bob).json() == []


def test_share_validation(client, alice, bob):
    file_id = upload(client, alice).json()["uploaded"][0]["id"]
    assert _share(client, alice, file_id, "alice@example.com").status_code == 400
    assert _share(client, alice, file_id, "nobody@example.com").status_code == 404

    # Sharing twice updates the permission instead of creating a duplicate.
    _share(client, alice, file_id, "bob@example.com", "viewer")
    _share(client, alice, file_id, "bob@example.com", "editor")
    shares = client.get(f"{API}/files/{file_id}/shares", headers=alice).json()
    assert len(shares) == 1
    assert shares[0]["permission"] == "editor"


def test_trashed_file_is_hidden_from_recipient(client, alice, bob):
    file_id = upload(client, alice).json()["uploaded"][0]["id"]
    _share(client, alice, file_id, "bob@example.com")
    client.delete(f"{API}/files/{file_id}", headers=alice)
    assert client.get(f"{API}/files/{file_id}", headers=bob).status_code == 404
    assert client.get(f"{API}/shares/with-me", headers=bob).json() == []
