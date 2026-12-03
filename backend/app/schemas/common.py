"""Schemas and validators shared across routers."""

from typing import Annotated, Generic, TypeVar

from pydantic import AfterValidator, BaseModel, StringConstraints

T = TypeVar("T")


class Message(BaseModel):
    message: str


class Page(BaseModel, Generic[T]):
    """Standard shape for every paginated list."""

    items: list[T]
    total: int
    page: int
    page_size: int


def _validate_password(value: str) -> str:
    if len(value) < 8:
        raise ValueError("Password must be at least 8 characters long")
    if len(value) > 128:
        raise ValueError("Password must be at most 128 characters long")
    if not any(ch.isalpha() for ch in value) or not any(ch.isdigit() for ch in value):
        raise ValueError("Password must contain at least one letter and one number")
    return value


Password = Annotated[str, AfterValidator(_validate_password)]
FullName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
ItemName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
