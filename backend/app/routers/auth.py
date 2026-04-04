import uuid

from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import select

from app.dependencies import CurrentUser, DB
from app.models.user import User
from app.schemas.users import UserCreate, UserProfile

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register-profile", response_model=UserProfile, status_code=status.HTTP_201_CREATED)
async def register_profile(
    request: Request,
    body: UserCreate,
    current_user: CurrentUser,
    db: DB,
) -> UserProfile:
    """
    Called immediately after Supabase signup to create the user's profile row.
    The JWT sub claim becomes the user's UUID.
    """
    user_id = uuid.UUID(current_user["sub"])

    # Check if profile already exists (idempotent)
    existing = await db.get(User, user_id)
    if existing:
        return UserProfile.model_validate(existing)

    # Check username uniqueness
    result = await db.execute(select(User).where(User.username == body.username))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already taken",
        )

    user = User(
        id=user_id,
        username=body.username,
        display_name=body.display_name,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return UserProfile.model_validate(user)


@router.get("/me", response_model=UserProfile)
async def get_me(current_user: CurrentUser, db: DB) -> UserProfile:
    user_id = uuid.UUID(current_user["sub"])
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")
    return UserProfile.model_validate(user)
