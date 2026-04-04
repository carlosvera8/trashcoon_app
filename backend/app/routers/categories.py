from fastapi import APIRouter
from sqlalchemy import select

from app.dependencies import DB
from app.models.post import Category
from app.schemas.posts import CategoryResponse

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryResponse])
async def list_categories(db: DB) -> list[CategoryResponse]:
    result = await db.execute(select(Category).order_by(Category.id))
    return [CategoryResponse.model_validate(c) for c in result.scalars().all()]
