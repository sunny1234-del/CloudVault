"""Sharing endpoints. Access is validated on the server for every operation."""

from itertools import groupby
from uuid import UUID

from fastapi import APIRouter, Request, Response

from app.core.dependencies import CurrentUser, DbSession, client_ip
from app.models.file_share import FileShare
from app.schemas.file import FileOut
from app.schemas.sharing import (
    ShareCreate,
    SharedByMeItem,
    SharedWithMeItem,
    ShareOut,
    ShareUpdate,
)
from app.schemas.user import UserBrief
from app.services import sharing_service

router = APIRouter(tags=["Sharing"])


def _share_out(share: FileShare) -> ShareOut:
    return ShareOut(
        id=share.id,
        permission=share.permission,
        created_at=share.created_at,
        user=UserBrief.model_validate(share.shared_with),
    )


@router.post("/files/{file_id}/shares", response_model=ShareOut, status_code=201)
def create_share(
    file_id: UUID, body: ShareCreate, request: Request, user: CurrentUser, db: DbSession
) -> ShareOut:
    share = sharing_service.create_share(
        db,
        user,
        file_id,
        email=body.email,
        permission=body.permission,
        ip_address=client_ip(request),
    )
    return _share_out(share)


@router.get("/files/{file_id}/shares", response_model=list[ShareOut])
def list_file_shares(file_id: UUID, user: CurrentUser, db: DbSession) -> list[ShareOut]:
    return [_share_out(s) for s in sharing_service.list_shares_for_file(db, user, file_id)]


@router.get("/shares/with-me", response_model=list[SharedWithMeItem])
def shared_with_me(user: CurrentUser, db: DbSession) -> list[SharedWithMeItem]:
    return [
        SharedWithMeItem(
            share_id=share.id,
            permission=share.permission,
            shared_at=share.created_at,
            file=FileOut.model_validate(share.file),
            owner=UserBrief.model_validate(share.file.owner),
        )
        for share in sharing_service.list_shared_with_me(db, user)
    ]


@router.get("/shares/by-me", response_model=list[SharedByMeItem])
def shared_by_me(user: CurrentUser, db: DbSession) -> list[SharedByMeItem]:
    shares = sharing_service.list_shared_by_me(db, user)
    # The service returns shares ordered by file, so they can be grouped directly.
    return [
        SharedByMeItem(
            file=FileOut.model_validate(group[0].file),
            shares=[_share_out(s) for s in group],
        )
        for group in (list(g) for _, g in groupby(shares, key=lambda s: s.file_id))
    ]


@router.patch("/shares/{share_id}", response_model=ShareOut)
def update_share(
    share_id: UUID, body: ShareUpdate, request: Request, user: CurrentUser, db: DbSession
) -> ShareOut:
    share = sharing_service.update_share(
        db, user, share_id, permission=body.permission, ip_address=client_ip(request)
    )
    return _share_out(share)


@router.delete("/shares/{share_id}", status_code=204)
def revoke_share(share_id: UUID, request: Request, user: CurrentUser, db: DbSession) -> Response:
    sharing_service.revoke_share(db, user, share_id, ip_address=client_ip(request))
    return Response(status_code=204)
