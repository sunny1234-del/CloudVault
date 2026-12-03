from pydantic import BaseModel, EmailStr

from app.schemas.common import FullName, Password
from app.schemas.user import UserOut


class RegisterRequest(BaseModel):
    full_name: FullName
    email: EmailStr
    password: Password


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: Password
