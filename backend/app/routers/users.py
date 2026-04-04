import uuid

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select

from app.dependencies import CurrentUser, DB
from app.models.post import Post
from app.models.user import User
from app.schemas.posts import PostResponse
from app.schemas.users import UserProfile, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me/posts", response_model=list[PostResponse])
async def get_my_posts(current_user: CurrentUser, db: DB) -> list[PostResponse]:
    user_id = uuid.UUID(current_user["sub"])
    result = await db.execute(
        select(Post)
        .where(Post.author_id == user_id)
        .where(Post.status != "removed")
        .order_by(Post.created_at.desc())
        .limit(100)
    )
    posts = result.scalars().all()

    from app.models.post import Category
    from app.routers.posts import _build_post_response

    items = []
    for post in posts:
        author = await db.get(User, post.author_id)
        category = await db.get(Category, post.category_id)
        claimed_user = await db.get(User, post.claimed_by) if post.claimed_by else None
        items.append(_build_post_response(post, category, author, claimed_user, None, False))
    return items


@router.get("/{user_id}", response_model=UserProfile)
async def get_user(user_id: uuid.UUID, db: DB) -> UserProfile:
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserProfile.model_validate(user)


@router.patch("/me", response_model=UserProfile)
async def update_me(body: UserUpdate, current_user: CurrentUser, db: DB) -> UserProfile:
    user_id = uuid.UUID(current_user["sub"])
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")

    if body.display_name is not None:
        user.display_name = body.display_name
    if body.bio is not None:
        user.bio = body.bio
    if body.avatar_url is not None:
        user.avatar_url = body.avatar_url

    await db.commit()
    await db.refresh(user)
    return UserProfile.model_validate(user)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(current_user: CurrentUser, db: DB) -> None:
    """
    Hard delete: removes the user's profile row.
    The ON DELETE CASCADE in the DB removes all their posts, saves, and reports.
    The Supabase Auth user must also be deleted — call supabase.auth.admin.deleteUser()
    from a Supabase Edge Function or the client after this endpoint succeeds.
    """
    user_id = uuid.UUID(current_user["sub"])
    user = await db.get(User, user_id)
    if user:
        await db.delete(user)
        await db.commit()
