import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class UserBrief(BaseModel):
    id: uuid.UUID
    username: str
    display_name: str | None
    avatar_url: str | None

    model_config = {"from_attributes": True}


class UserProfile(UserBrief):
    bio: str | None
    posts_count: int
    claims_count: int
    created_at: datetime


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=30, pattern=r"^[a-z0-9_]+$")
    display_name: str | None = Field(None, max_length=60)


class UserUpdate(BaseModel):
    display_name: str | None = Field(None, max_length=60)
    bio: str | None = Field(None, max_length=300)
    avatar_url: str | None = None
