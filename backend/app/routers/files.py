"""File endpoints: upload, list, download, preview, rename, move, trash."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, File, Form, Query, Request, Response, UploadFile
from fastapi.responses import StreamingResponse

from app.core.config import settings
from app.core.dependencies import CurrentUser, DbSession, client_ip
from app.core.exceptions import AppError
from app.models.file import File as FileModel
from app.schemas.common import Message, Page
from app.schemas.file import FileLink, FileOut, FileUpdate, UploadFailure, UploadResult
from app.schemas.folder import TrashContents
from app.services import activity_service, file_service, trash_service
from app.storage.factory import get_storage
from app.utils.filenames import content_disposition, preview_mime_for

router = APIRouter(tags=["Files"])

MAX_FILES_PER_REQUEST = 20
Category = Literal["image", "document", "video", "audio", "archive", "other"]


def _stream_file(file: FileModel, *, inline: bool) -> StreamingResponse:
    storage = get_storage()
    if not storage.exists(file.storage_key):
        raise AppError(404, "CONTENT_MISSING", "The stored content of this file is missing.")

    if inline:
        media_type = preview_mime_for(file.extension)
        if media_type is None:
            raise AppError(415, "PREVIEW_UNSUPPORTED", "This file type cannot be previewed.")
    else:
        # Always download as a generic binary so the browser never runs the content.
        media_type = "application/octet-stream"

    return StreamingResponse(
        storage.open(file.storage_key),
        media_type=media_type,
        headers={
            "Content-Disposition": content_disposition(file.name, inline=inline),
            "Content-Length": str(file.size_bytes),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


# --- Upload -------------------------------------------------------------------


@router.post("/files/upload", response_model=UploadResult, status_code=201)
def upload_files(
    request: Request,
    user: CurrentUser,
    db: DbSession,
    files: Annotated[list[UploadFile], File(description="One or more files")],
    folder_id: Annotated[UUID | None, Form()] = None,
) -> UploadResult:
    if len(files) > MAX_FILES_PER_REQUEST:
        raise AppError(
            400, "TOO_MANY_FILES", f"Upload at most {MAX_FILES_PER_REQUEST} files at a time."
        )

    uploaded: list[FileOut] = []
    failed: list[UploadFailure] = []
    first_error: AppError | None = None
    for upload in files:
        try:
            file = file_service.upload_file(
                db,
                user,
                filename=upload.filename,
                stream=upload.file,
                folder_id=folder_id,
                ip_address=client_ip(request),
            )
            uploaded.append(FileOut.model_validate(file))
        except AppError as error:
            first_error = first_error or error
            failed.append(
                UploadFailure(name=upload.filename or "file", detail=error.detail, code=error.code)
            )

    # When nothing could be stored, answer with the real error status.
    if not uploaded and first_error is not None:
        raise first_error
    return UploadResult(uploaded=uploaded, failed=failed)


@router.put("/files/{file_id}/content", response_model=FileOut)
def replace_file_content(
    file_id: UUID,
    request: Request,
    user: CurrentUser,
    db: DbSession,
    file: Annotated[UploadFile, File(description="The new content")],
) -> FileOut:
    """Owner or Editor: replace the content of an existing file."""
    updated = file_service.replace_content(
        db, user, file_id, stream=file.file, ip_address=client_ip(request)
    )
    return FileOut.model_validate(updated)


# --- List and read ------------------------------------------------------------


@router.get("/files", response_model=Page[FileOut])
def list_files(
    user: CurrentUser,
    db: DbSession,
    folder_id: UUID | None = None,
    all_folders: bool = Query(False, description="Search every folder, not only one"),
    search: str | None = Query(None, max_length=255),
    type: Category | None = None,
    sort_by: Literal["name", "size", "date"] = "date",
    order: Literal["asc", "desc"] = "desc",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
) -> Page[FileOut]:
    items, total = file_service.list_files(
        db,
        user,
        folder_id=folder_id,
        all_folders=all_folders or bool(search) or type is not None,
        search=search.strip() if search else None,
        category=type,
        sort_by=sort_by,
        order=order,
        page=page,
        page_size=page_size,
    )
    return Page[FileOut](
        items=[FileOut.model_validate(f) for f in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/files/{file_id}", response_model=FileOut)
def get_file(file_id: UUID, user: CurrentUser, db: DbSession) -> FileOut:
    file, _ = file_service.get_file_access(db, user, file_id, include_deleted=True)
    return FileOut.model_validate(file)


@router.get("/files/{file_id}/link", response_model=FileLink)
def get_file_link(
    file_id: UUID,
    user: CurrentUser,
    db: DbSession,
    disposition: Literal["attachment", "inline"] = "attachment",
) -> FileLink:
    """With S3 storage: a short-lived presigned URL. With local storage: ``url`` is null
    and the client calls /download or /preview instead."""
    file, _ = file_service.get_file_access(db, user, file_id)
    inline = disposition == "inline"
    content_type = preview_mime_for(file.extension) if inline else "application/octet-stream"
    if content_type is None:
        raise AppError(415, "PREVIEW_UNSUPPORTED", "This file type cannot be previewed.")

    expires_in = settings.S3_PRESIGNED_URL_EXPIRE_SECONDS
    url = get_storage().presigned_url(
        file.storage_key, file.name, content_type, inline=inline, expires_in=expires_in
    )
    if url is not None and not inline:
        activity_service.log(
            db, user_id=user.id, action="file.download", resource_type="file",
            resource_id=file.id, details={"name": file.name}, ip_address=None,
        )  # fmt: skip
        db.commit()
    return FileLink(url=url, expires_in=expires_in if url else None)


@router.get("/files/{file_id}/download")
def download_file(
    file_id: UUID, request: Request, user: CurrentUser, db: DbSession
) -> StreamingResponse:
    file, _ = file_service.get_file_access(db, user, file_id)
    response = _stream_file(file, inline=False)
    activity_service.log(
        db, user_id=user.id, action="file.download", resource_type="file", resource_id=file.id,
        details={"name": file.name}, ip_address=client_ip(request),
    )  # fmt: skip
    db.commit()
    return response


@router.get("/files/{file_id}/preview")
def preview_file(file_id: UUID, user: CurrentUser, db: DbSession) -> StreamingResponse:
    file, _ = file_service.get_file_access(db, user, file_id)
    return _stream_file(file, inline=True)


# --- Change -------------------------------------------------------------------


@router.patch("/files/{file_id}", response_model=FileOut)
def update_file(
    file_id: UUID, body: FileUpdate, request: Request, user: CurrentUser, db: DbSession
) -> FileOut:
    file = file_service.update_file(
        db,
        user,
        file_id,
        fields_set=body.model_fields_set,
        name=body.name,
        folder_id=body.folder_id,
        ip_address=client_ip(request),
    )
    return FileOut.model_validate(file)


@router.delete("/files/{file_id}", response_model=Message)
def trash_file(file_id: UUID, request: Request, user: CurrentUser, db: DbSession) -> Message:
    file_service.trash_file(db, user, file_id, ip_address=client_ip(request))
    return Message(message="File moved to Trash.")


@router.post("/files/{file_id}/restore", response_model=FileOut)
def restore_file(file_id: UUID, request: Request, user: CurrentUser, db: DbSession) -> FileOut:
    file = file_service.restore_file(db, user, file_id, ip_address=client_ip(request))
    return FileOut.model_validate(file)


@router.delete("/files/{file_id}/permanent", status_code=204)
def delete_file_permanently(
    file_id: UUID, request: Request, user: CurrentUser, db: DbSession
) -> Response:
    file_service.delete_file_permanently(db, user, file_id, ip_address=client_ip(request))
    return Response(status_code=204)


# --- Trash --------------------------------------------------------------------


@router.get("/trash", response_model=TrashContents)
def list_trash(user: CurrentUser, db: DbSession) -> TrashContents:
    folders, files = trash_service.list_trash(db, user)
    return TrashContents.model_validate(
        {"folders": folders, "files": files, "retention_days": settings.TRASH_RETENTION_DAYS},
        from_attributes=True,
    )


@router.delete("/trash", response_model=Message)
def empty_trash(request: Request, user: CurrentUser, db: DbSession) -> Message:
    removed = trash_service.empty_trash(db, user, ip_address=client_ip(request))
    return Message(message=f"Trash emptied. {removed} file(s) permanently deleted.")
