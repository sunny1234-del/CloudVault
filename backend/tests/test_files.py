from tests.conftest import API, upload


def _usage(client, headers) -> int:
    return client.get(f"{API}/users/me", headers=headers).json()["storage_used_bytes"]


def test_upload_list_download(client, alice):
    response = upload(client, alice, "notes.txt", b"hello world")
    assert response.status_code == 201, response.text
    file = response.json()["uploaded"][0]
    assert file["name"] == "notes.txt"
    assert file["size_bytes"] == 11
    assert file["preview_kind"] == "text"
    assert _usage(client, alice) == 11

    listing = client.get(f"{API}/folders/contents", headers=alice).json()
    assert [f["name"] for f in listing["files"]] == ["notes.txt"]

    download = client.get(f"{API}/files/{file['id']}/download", headers=alice)
    assert download.status_code == 200
    assert download.content == b"hello world"
    assert "attachment" in download.headers["content-disposition"]

    preview = client.get(f"{API}/files/{file['id']}/preview", headers=alice)
    assert preview.status_code == 200
    assert preview.headers["content-type"].startswith("text/plain")


def test_duplicate_name_gets_a_number(client, alice):
    upload(client, alice, "report.pdf", b"one")
    second = upload(client, alice, "report.pdf", b"two").json()["uploaded"][0]
    assert second["name"] == "report (1).pdf"


def test_path_traversal_name_is_neutralised(client, alice):
    file = upload(client, alice, "../../etc/passwd.txt", b"x").json()["uploaded"][0]
    assert file["name"] == "passwd.txt"


def test_blocked_extension_is_rejected(client, alice):
    response = upload(client, alice, "virus.exe", b"MZ")
    assert response.status_code == 400
    assert response.json()["code"] == "FILE_TYPE_BLOCKED"


def test_file_over_size_limit_is_rejected(client, alice):
    too_big = b"x" * (5 * 1024 * 1024 + 1)  # the test limit is 5 MB
    response = upload(client, alice, "big.bin", too_big)
    assert response.status_code == 413
    assert response.json()["code"] == "FILE_TOO_LARGE"
    assert _usage(client, alice) == 0


def test_quota_is_enforced(client, alice):
    chunk = b"x" * (4 * 1024 * 1024)  # quota in tests is 10 MB
    assert upload(client, alice, "a.bin", chunk).status_code == 201
    assert upload(client, alice, "b.bin", chunk).status_code == 201
    third = upload(client, alice, "c.bin", chunk)
    assert third.status_code == 413
    assert third.json()["code"] == "QUOTA_EXCEEDED"


def test_other_user_cannot_see_or_touch_file(client, alice, bob):
    file_id = upload(client, alice).json()["uploaded"][0]["id"]
    # Bob gets 404 (not 403) so he cannot even learn that the file exists.
    assert client.get(f"{API}/files/{file_id}", headers=bob).status_code == 404
    assert client.get(f"{API}/files/{file_id}/download", headers=bob).status_code == 404
    assert (
        client.patch(f"{API}/files/{file_id}", headers=bob, json={"name": "x.txt"}).status_code
        == 404
    )
    assert client.delete(f"{API}/files/{file_id}", headers=bob).status_code == 404
    assert client.get(f"{API}/folders/contents", headers=bob).json()["files"] == []


def test_rename_search_sort_and_filter(client, alice):
    upload(client, alice, "b-photo.png", b"12345")
    file_id = upload(client, alice, "a-notes.txt", b"1").json()["uploaded"][0]["id"]

    renamed = client.patch(f"{API}/files/{file_id}", headers=alice, json={"name": "z-notes.txt"})
    assert renamed.status_code == 200
    assert renamed.json()["name"] == "z-notes.txt"

    by_size = client.get(
        f"{API}/folders/contents", headers=alice, params={"sort_by": "size", "order": "desc"}
    ).json()["files"]
    assert [f["name"] for f in by_size] == ["b-photo.png", "z-notes.txt"]

    search = client.get(f"{API}/folders/contents", headers=alice, params={"search": "NOTES"}).json()
    assert [f["name"] for f in search["files"]] == ["z-notes.txt"]

    images = client.get(f"{API}/folders/contents", headers=alice, params={"type": "image"}).json()
    assert [f["name"] for f in images["files"]] == ["b-photo.png"]


def test_trash_restore_and_permanent_delete(client, alice):
    file_id = upload(client, alice, "notes.txt", b"hello").json()["uploaded"][0]["id"]

    assert client.delete(f"{API}/files/{file_id}", headers=alice).status_code == 200
    assert client.get(f"{API}/folders/contents", headers=alice).json()["files"] == []
    assert len(client.get(f"{API}/trash", headers=alice).json()["files"]) == 1
    assert _usage(client, alice) == 5  # trashed files still count

    assert client.post(f"{API}/files/{file_id}/restore", headers=alice).status_code == 200
    assert len(client.get(f"{API}/folders/contents", headers=alice).json()["files"]) == 1

    client.delete(f"{API}/files/{file_id}", headers=alice)
    assert client.delete(f"{API}/files/{file_id}/permanent", headers=alice).status_code == 204
    assert client.get(f"{API}/trash", headers=alice).json()["files"] == []
    assert _usage(client, alice) == 0


def test_dashboard_summary(client, alice):
    upload(client, alice, "photo.png", b"1234")
    upload(client, alice, "notes.txt", b"12")
    summary = client.get(f"{API}/users/me/dashboard", headers=alice).json()
    assert summary["total_files"] == 2
    assert summary["storage_used_bytes"] == 6
    by_category = {c["category"]: c["bytes"] for c in summary["usage_by_category"]}
    assert by_category["image"] == 4
    assert by_category["document"] == 2
