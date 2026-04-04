import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.users import UserBrief


class CategoryResponse(BaseModel):
    id: int
    slug: str
    label: str
    icon: str

    model_config = {"from_attributes": True}


class PostCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=100)
    description: str | None = Field(None, max_length=1000)
    category_id: int
    image_urls: list[str] = Field(..., min_length=1, max_length=5)
    thumbnail_url: str
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)
    address_hint: str | None = Field(None, max_length=200)


class PostUpdate(BaseModel):
    title: str | None = Field(None, min_length=3, max_length=100)
    description: str | None = Field(None, max_length=1000)
    address_hint: str | None = Field(None, max_length=200)


class PostResponse(BaseModel):
    id: uuid.UUID
    title: str
    description: str | None
    image_urls: list[str]
    thumbnail_url: str | None
    category: CategoryResponse
    status: str
    lat: float
    lng: float
    address_hint: str | None
    distance_meters: float | None = None   # populated in list/search queries
    author: UserBrief
    claimed_by: UserBrief | None = None
    claimed_at: datetime | None
    expires_at: datetime
    view_count: int
    save_count: int
    is_saved: bool = False             # relative to the requesting user
    created_at: datetime


class PostListResponse(BaseModel):
    items: list[PostResponse]
    next_cursor: str | None
    total_nearby: int


class ReportCreate(BaseModel):
    reason: str = Field(..., pattern=r"^(spam|inappropriate|already_gone|wrong_location|other)$")
    note: str | None = Field(None, max_length=500)
