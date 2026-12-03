"""Folder endpoints: create, browse, rename, move, trash, restore."""

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response

from app.core.dependencies import CurrentUser, DbSession, client_ip
from app.schemas.common import Message
from app.schemas.file import FileOut
from app.schemas.folder import (
    Breadcrumb,
    FolderContents,
    FolderCreate,
    FolderOut,
    FolderTreeItem,
    FolderUpdate,
)
from app.services import file_service, folder_service, trash_service

router = APIRouter(prefix="/folders", tags=["Folders"])

Category = Literal["image", "document", "video", "audio", "archive", "other"]


@router.post("", response_model=FolderOut, status_code=201)
def create_folder(
    body: FolderCreate, request: Request, user: CurrentUser, db: DbSession
) -> FolderOut:
    folder = folder_service.create_folder(
        db, user, name=body.name, parent_id=body.parent_id, ip_address=client_ip(request)
    )
    return FolderOut.model_validate(folder)


# Note: the fixed paths (/contents, /tree) are declared before /{folder_id}
# so they are not mistaken for a folder ID.


@router.get("/contents", response_model=FolderContents)
def get_contents(
    user: CurrentUser,
    db: DbSession,
    folder_id: UUID | None = Query(None, description="Omit for the root"),
    search: str | None = Query(None, max_length=255),
    type: Category | None = None,
    sort_by: Literal["name", "size", "date"] = "name",
    order: Literal["asc", "desc"] = "asc",
) -> FolderContents:
    """Everything the My Files page needs in one call.

    Without ``search`` or ``type`` it lists one folder. With either of them it
    searches across all of the user's folders.
    """
    search = search.strip() if search else None
    searching = bool(search) or type is not None
    folder = folder_service.get_owned_folder(db, user, folder_id) if folder_id else None

    files, _ = file_service.list_files(
        db,
        user,
        folder_id=folder_id,
        all_folders=searching,
        search=search,
        category=type,
        sort_by=sort_by,
        order=order,
        page=1,
        page_size=1000,
    )
    if type is not None:
        folders = []  # a type filter only applies to files
    else:
        folders = folder_service.list_child_folders(db, user, folder_id, search)

    return FolderContents(
        folder=FolderOut.model_validate(folder) if folder else None,
        breadcrumbs=[
            Breadcrumb(id=f.id, name=f.name) for f in folder_service.get_breadcrumbs(db, folder)
        ],
        folders=[FolderOut.model_validate(f) for f in folders],
        files=[FileOut.model_validate(f) for f in files],
        searching=searching,
    )


@router.get("/tree", response_model=list[FolderTreeItem])
def get_tree(user: CurrentUser, db: DbSession) -> list[FolderTreeItem]:
    """Flat list of all active folders. The Move dialog builds the tree from it."""
    return [FolderTreeItem.model_validate(f) for f in folder_service.list_tree(db, user)]


@router.get("/{folder_id}/breadcrumbs", response_model=list[Breadcrumb])
def get_breadcrumbs(folder_id: UUID, user: CurrentUser, db: DbSession) -> list[Breadcrumb]:
    folder = folder_service.get_owned_folder(db, user, folder_id)
    return [Breadcrumb(id=f.id, name=f.name) for f in folder_service.get_breadcrumbs(db, folder)]


@router.patch("/{folder_id}", response_model=FolderOut)
def update_folder(
    folder_id: UUID, body: FolderUpdate, request: Request, user: CurrentUser, db: DbSession
) -> FolderOut:
    folder = folder_service.update_folder(
        db,
        user,
        folder_id,
        fields_set=body.model_fields_set,
        name=body.name,
        parent_id=body.parent_id,
        ip_address=client_ip(request),
    )
    return FolderOut.model_validate(folder)


@router.delete("/{folder_id}", response_model=Message)
def trash_folder(folder_id: UUID, request: Request, user: CurrentUser, db: DbSession) -> Message:
    folder_service.trash_folder(db, user, folder_id, ip_address=client_ip(request))
    return Message(message="Folder moved to Trash.")


@router.post("/{folder_id}/restore", response_model=FolderOut)
def restore_folder(
    folder_id: UUID, request: Request, user: CurrentUser, db: DbSession
) -> FolderOut:
    folder = folder_service.restore_folder(db, user, folder_id, ip_address=client_ip(request))
    return FolderOut.model_validate(folder)


@router.delete("/{folder_id}/permanent", status_code=204)
def delete_folder_permanently(
    folder_id: UUID, request: Request, user: CurrentUser, db: DbSession
) -> Response:
    trash_service.delete_folder_permanently(db, user, folder_id, ip_address=client_ip(request))
    return Response(status_code=204)
