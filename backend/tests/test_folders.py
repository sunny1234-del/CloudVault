from tests.conftest import API, upload


def _create(client, headers, name, parent_id=None):
    return client.post(
        f"{API}/folders", headers=headers, json={"name": name, "parent_id": parent_id}
    )


def test_create_nested_folders_and_breadcrumbs(client, alice):
    docs = _create(client, alice, "Documents").json()
    work = _create(client, alice, "Work", docs["id"]).json()

    contents = client.get(
        f"{API}/folders/contents", headers=alice, params={"folder_id": work["id"]}
    ).json()
    assert [b["name"] for b in contents["breadcrumbs"]] == ["Documents", "Work"]

    root = client.get(f"{API}/folders/contents", headers=alice).json()
    assert [f["name"] for f in root["folders"]] == ["Documents"]


def test_duplicate_folder_name_conflicts(client, alice):
    assert _create(client, alice, "Photos").status_code == 201
    duplicate = _create(client, alice, "Photos")
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "NAME_CONFLICT"


def test_folder_cannot_be_moved_into_its_own_child(client, alice):
    parent = _create(client, alice, "Parent").json()
    child = _create(client, alice, "Child", parent["id"]).json()
    response = client.patch(
        f"{API}/folders/{parent['id']}", headers=alice, json={"parent_id": child["id"]}
    )
    assert response.status_code == 400
    assert response.json()["code"] == "INVALID_MOVE"


def test_move_file_between_folders(client, alice):
    folder = _create(client, alice, "Inbox").json()
    file_id = upload(client, alice, "notes.txt").json()["uploaded"][0]["id"]

    moved = client.patch(f"{API}/files/{file_id}", headers=alice, json={"folder_id": folder["id"]})
    assert moved.status_code == 200
    assert moved.json()["folder_id"] == folder["id"]

    back = client.patch(f"{API}/files/{file_id}", headers=alice, json={"folder_id": None})
    assert back.json()["folder_id"] is None


def test_cannot_use_another_users_folder(client, alice, bob):
    folder = _create(client, alice, "Private").json()
    assert upload(client, bob, "x.txt", folder_id=folder["id"]).status_code == 404
    assert _create(client, bob, "Inside", folder["id"]).status_code == 404


def test_trash_and_restore_folder_with_contents(client, alice):
    folder = _create(client, alice, "Project").json()
    upload(client, alice, "plan.txt", b"plan", folder_id=folder["id"])

    assert client.delete(f"{API}/folders/{folder['id']}", headers=alice).status_code == 200
    trash = client.get(f"{API}/trash", headers=alice).json()
    # Only the folder is listed. The file inside comes back with it.
    assert [f["name"] for f in trash["folders"]] == ["Project"]
    assert trash["files"] == []

    assert client.post(f"{API}/folders/{folder['id']}/restore", headers=alice).status_code == 200
    contents = client.get(
        f"{API}/folders/contents", headers=alice, params={"folder_id": folder["id"]}
    ).json()
    assert [f["name"] for f in contents["files"]] == ["plan.txt"]


def test_permanent_folder_delete_frees_storage(client, alice):
    folder = _create(client, alice, "Old").json()
    upload(client, alice, "big.txt", b"x" * 100, folder_id=folder["id"])
    client.delete(f"{API}/folders/{folder['id']}", headers=alice)

    assert (
        client.delete(f"{API}/folders/{folder['id']}/permanent", headers=alice).status_code == 204
    )
    me = client.get(f"{API}/users/me", headers=alice).json()
    assert me["storage_used_bytes"] == 0
