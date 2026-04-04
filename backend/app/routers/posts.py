import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query, Request, status
from geoalchemy2.functions import ST_DWithin, ST_MakePoint, ST_SetSRID, ST_X, ST_Y
from geoalchemy2.functions import ST_Distance
from sqlalchemy import func, select, text
from sqlalchemy.orm import selectinload

from app.dependencies import CurrentUser, DB, OptionalUser
from app.models.post import Category, Post
from app.models.user import User
from app.schemas.posts import (
    PostCreate,
    PostListResponse,
    PostResponse,
    PostUpdate,
    ReportCreate,
)
from app.schemas.users import UserBrief

router = APIRouter(prefix="/posts", tags=["posts"])


def _build_post_response(
    post: Post,
    category: Category,
    author: User,
    claimed_by_user: User | None,
    distance_meters: float | None,
    is_saved: bool,
) -> PostResponse:
    from app.schemas.posts import CategoryResponse

    return PostResponse(
        id=post.id,
        title=post.title,
        description=post.description,
        image_urls=post.image_urls,
        thumbnail_url=post.thumbnail_url,
        category=CategoryResponse.model_validate(category),
        status=post.status,
        lat=float(ST_Y(post.location).scalar()),  # type: ignore[arg-type]
        lng=float(ST_X(post.location).scalar()),  # type: ignore[arg-type]
        address_hint=post.address_hint,
        distance_meters=distance_meters,
        author=UserBrief.model_validate(author),
        claimed_by=UserBrief.model_validate(claimed_by_user) if claimed_by_user else None,
        claimed_at=post.claimed_at,
        expires_at=post.expires_at,
        view_count=post.view_count,
        save_count=post.save_count,
        is_saved=is_saved,
        created_at=post.created_at,
    )


@router.get("", response_model=PostListResponse)
async def search_posts(
    request: Request,
    db: DB,
    current_user: OptionalUser,
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius: int = Query(5000, ge=100, le=50000),  # meters, max 50km
    category: str | None = Query(None),
    status_filter: str = Query("available", alias="status"),
    limit: int = Query(50, ge=1, le=100),
) -> PostListResponse:
    """
    Returns posts within `radius` meters of (lat, lng), ordered by distance.
    Uses PostGIS ST_DWithin on a geography cast for accurate meter-based distance.
    """
    search_point = ST_SetSRID(ST_MakePoint(lng, lat), 4326)

    stmt = (
        select(
            Post,
            ST_Distance(
                func.cast(Post.location, text("geography")),
                func.cast(search_point, text("geography")),
            ).label("distance_meters"),
        )
        .where(Post.status == status_filter)
        .where(Post.expires_at > datetime.now(tz=timezone.utc))
        .where(
            ST_DWithin(
                func.cast(Post.location, text("geography")),
                func.cast(search_point, text("geography")),
                radius,
            )
        )
        .order_by(text("distance_meters"))
        .limit(limit)
    )

    if category:
        cat_result = await db.execute(select(Category).where(Category.slug == category))
        cat = cat_result.scalar_one_or_none()
        if cat:
            stmt = stmt.where(Post.category_id == cat.id)

    result = await db.execute(stmt)
    rows = result.all()

    # Count total nearby (without limit) for pagination context
    count_stmt = (
        select(func.count())
        .select_from(Post)
        .where(Post.status == status_filter)
        .where(Post.expires_at > datetime.now(tz=timezone.utc))
        .where(
            ST_DWithin(
                func.cast(Post.location, text("geography")),
                func.cast(search_point, text("geography")),
                radius,
            )
        )
    )
    total = (await db.execute(count_stmt)).scalar_one()

    items = []
    for post, distance in rows:
        author = await db.get(User, post.author_id)
        category_obj = await db.get(Category, post.category_id)
        claimed_user = await db.get(User, post.claimed_by) if post.claimed_by else None
        items.append(
            _build_post_response(post, category_obj, author, claimed_user, float(distance), False)
        )

    return PostListResponse(items=items, next_cursor=None, total_nearby=total)


@router.post("", response_model=PostResponse, status_code=status.HTTP_201_CREATED)
async def create_post(
    request: Request,
    body: PostCreate,
    current_user: CurrentUser,
    db: DB,
) -> PostResponse:
    author_id = uuid.UUID(current_user["sub"])

    category = await db.get(Category, body.category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid category")

    author = await db.get(User, author_id)
    if not author:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User profile not found")

    post = Post(
        author_id=author_id,
        category_id=body.category_id,
        title=body.title,
        description=body.description,
        image_urls=body.image_urls,
        thumbnail_url=body.thumbnail_url,
        location=f"SRID=4326;POINT({body.lng} {body.lat})",
        address_hint=body.address_hint,
    )
    db.add(post)

    # Increment author's post count
    author.posts_count += 1

    await db.commit()
    await db.refresh(post)

    return _build_post_response(post, category, author, None, None, False)


@router.get("/{post_id}", response_model=PostResponse)
async def get_post(post_id: uuid.UUID, db: DB, current_user: OptionalUser) -> PostResponse:
    post = await db.get(Post, post_id)
    if not post or post.status == "removed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    # Increment view count (fire-and-forget style — don't fail request if this fails)
    post.view_count += 1
    await db.commit()

    author = await db.get(User, post.author_id)
    category = await db.get(Category, post.category_id)
    claimed_user = await db.get(User, post.claimed_by) if post.claimed_by else None

    return _build_post_response(post, category, author, claimed_user, None, False)


@router.patch("/{post_id}", response_model=PostResponse)
async def update_post(
    post_id: uuid.UUID,
    body: PostUpdate,
    current_user: CurrentUser,
    db: DB,
) -> PostResponse:
    post = await db.get(Post, post_id)
    if not post or post.status == "removed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    if str(post.author_id) != current_user["sub"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your post")

    if body.title is not None:
        post.title = body.title
    if body.description is not None:
        post.description = body.description
    if body.address_hint is not None:
        post.address_hint = body.address_hint

    await db.commit()
    await db.refresh(post)

    author = await db.get(User, post.author_id)
    category = await db.get(Category, post.category_id)
    claimed_user = await db.get(User, post.claimed_by) if post.claimed_by else None
    return _build_post_response(post, category, author, claimed_user, None, False)


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(post_id: uuid.UUID, current_user: CurrentUser, db: DB) -> None:
    post = await db.get(Post, post_id)
    if not post or post.status == "removed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    if str(post.author_id) != current_user["sub"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your post")

    post.status = "removed"
    await db.commit()


@router.post("/{post_id}/claim", response_model=PostResponse)
async def claim_post(post_id: uuid.UUID, current_user: CurrentUser, db: DB) -> PostResponse:
    post = await db.get(Post, post_id)
    if not post or post.status == "removed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    if post.status != "available":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=f"Post is already {post.status}"
        )

    claimer_id = uuid.UUID(current_user["sub"])
    if post.author_id == claimer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot claim your own post"
        )

    post.status = "claimed"
    post.claimed_by = claimer_id
    post.claimed_at = datetime.now(tz=timezone.utc)

    # Increment claimer's claims count
    claimer = await db.get(User, claimer_id)
    if claimer:
        claimer.claims_count += 1

    await db.commit()
    await db.refresh(post)

    author = await db.get(User, post.author_id)
    category = await db.get(Category, post.category_id)
    claimed_user = await db.get(User, post.claimed_by)
    return _build_post_response(post, category, author, claimed_user, None, False)


@router.post("/{post_id}/expire", status_code=status.HTTP_204_NO_CONTENT)
async def expire_post(post_id: uuid.UUID, current_user: CurrentUser, db: DB) -> None:
    post = await db.get(Post, post_id)
    if not post or post.status == "removed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    if str(post.author_id) != current_user["sub"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your post")

    post.status = "expired"
    await db.commit()


@router.post("/{post_id}/report", status_code=status.HTTP_204_NO_CONTENT)
async def report_post(
    post_id: uuid.UUID,
    body: ReportCreate,
    current_user: CurrentUser,
    db: DB,
    request: Request,
) -> None:
    from app.models.post import Post as PostModel

    post = await db.get(PostModel, post_id)
    if not post or post.status == "removed":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")

    # Use raw SQL insert to leverage the UNIQUE constraint without a separate model
    reporter_id = uuid.UUID(current_user["sub"])
    try:
        await db.execute(
            text(
                "INSERT INTO reports (reporter_id, post_id, reason, note) "
                "VALUES (:reporter_id, :post_id, :reason, :note) "
                "ON CONFLICT (reporter_id, post_id) DO NOTHING"
            ),
            {"reporter_id": reporter_id, "post_id": post_id, "reason": body.reason, "note": body.note},
        )
        await db.commit()
    except Exception:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR)


@router.post("/{post_id}/save", status_code=status.HTTP_204_NO_CONTENT)
async def save_post(post_id: uuid.UUID, current_user: CurrentUser, db: DB) -> None:
    user_id = uuid.UUID(current_user["sub"])
    await db.execute(
        text(
            "INSERT INTO saved_posts (user_id, post_id) VALUES (:user_id, :post_id) "
            "ON CONFLICT DO NOTHING"
        ),
        {"user_id": user_id, "post_id": post_id},
    )
    await db.execute(
        text("UPDATE posts SET save_count = save_count + 1 WHERE id = :post_id"),
        {"post_id": post_id},
    )
    await db.commit()


@router.delete("/{post_id}/save", status_code=status.HTTP_204_NO_CONTENT)
async def unsave_post(post_id: uuid.UUID, current_user: CurrentUser, db: DB) -> None:
    user_id = uuid.UUID(current_user["sub"])
    result = await db.execute(
        text(
            "DELETE FROM saved_posts WHERE user_id = :user_id AND post_id = :post_id"
        ),
        {"user_id": user_id, "post_id": post_id},
    )
    if result.rowcount:
        await db.execute(
            text("UPDATE posts SET save_count = GREATEST(save_count - 1, 0) WHERE id = :post_id"),
            {"post_id": post_id},
        )
    await db.commit()
