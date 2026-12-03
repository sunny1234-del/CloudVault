from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr

from app.schemas.file import FileOut
from app.schemas.user import UserBrief

Permission = Literal["viewer", "editor"]


class ShareCreate(BaseModel):
    email: EmailStr
    permission: Permission = "viewer"


class ShareUpdate(BaseModel):
    permission: Permission


class ShareOut(BaseModel):
    """One share as the owner sees it: who has access and at what level."""

    id: UUID
    permission: Permission
    created_at: datetime
    user: UserBrief


class SharedWithMeItem(BaseModel):
    share_id: UUID
    permission: Permission
    shared_at: datetime
    file: FileOut
    owner: UserBrief


class SharedByMeItem(BaseModel):
    file: FileOut
    shares: list[ShareOut]
