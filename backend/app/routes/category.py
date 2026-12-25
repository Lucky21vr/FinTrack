from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Budget, Category, RecurringTransaction, Transaction, User
from app.routes.auth import get_current_user
from app.schemas import (
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    MessageResponse,
    TransactionType,
)

router = APIRouter(prefix="/categories", tags=["Categories"])


def _category_with_counts(db: Session, category: Category) -> CategoryResponse:
    tx_count = (
        db.query(func.count(Transaction.id))
        .filter(Transaction.category_id == category.id)
        .scalar()
        or 0
    )
    budget_count = (
        db.query(func.count(Budget.id))
        .filter(Budget.category_id == category.id)
        .scalar()
        or 0
    )
    rec_count = (
        db.query(func.count(RecurringTransaction.id))
        .filter(RecurringTransaction.category_id == category.id)
        .scalar()
        or 0
    )
    return CategoryResponse(
        id=category.id,
        name=category.name,
        category_type=category.category_type,
        transaction_count=tx_count,
        budget_count=budget_count,
        recurring_count=rec_count,
    )


# Create category
@router.post(
    "/",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_category(
    category_data: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing_category = (
        db.query(Category)
        .filter(
            func.lower(Category.name) == category_data.name.lower(),
            Category.category_type == category_data.category_type,
            Category.user_id == current_user.id,
        )
        .first()
    )

    if existing_category:
        raise HTTPException(
            status_code=409,
            detail="Category already exists",
        )

    new_category = Category(
        name=category_data.name,
        category_type=category_data.category_type,
        user_id=current_user.id,
    )

    try:
        db.add(new_category)
        db.commit()
        db.refresh(new_category)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Category already exists",
        )

    return _category_with_counts(db, new_category)


# Get all categories belonging to current user (with usage counts)
@router.get("/", response_model=list[CategoryResponse])
def get_categories(
    category_type: TransactionType | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Category).filter(Category.user_id == current_user.id)
    if category_type:
        query = query.filter(Category.category_type == category_type)

    categories = query.order_by(Category.name.asc()).all()
    if not categories:
        return []

    category_ids = [c.id for c in categories]

    tx_counts = dict(
        db.query(Transaction.category_id, func.count(Transaction.id))
        .filter(Transaction.category_id.in_(category_ids))
        .group_by(Transaction.category_id)
        .all()
    )
    budget_counts = dict(
        db.query(Budget.category_id, func.count(Budget.id))
        .filter(Budget.category_id.in_(category_ids))
        .group_by(Budget.category_id)
        .all()
    )
    rec_counts = dict(
        db.query(
            RecurringTransaction.category_id,
            func.count(RecurringTransaction.id),
        )
        .filter(RecurringTransaction.category_id.in_(category_ids))
        .group_by(RecurringTransaction.category_id)
        .all()
    )

    return [
        CategoryResponse(
            id=cat.id,
            name=cat.name,
            category_type=cat.category_type,
            transaction_count=tx_counts.get(cat.id, 0),
            budget_count=budget_counts.get(cat.id, 0),
            recurring_count=rec_counts.get(cat.id, 0),
        )
        for cat in categories
    ]


# Update category
@router.put("/{category_id}", response_model=CategoryResponse)
def update_category(
    category_id: int,
    category_data: CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id,
            Category.user_id == current_user.id,
        )
        .first()
    )

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found",
        )

    # Duplicate name check (excluding self)
    duplicate = (
        db.query(Category)
        .filter(
            Category.id != category_id,
            Category.user_id == current_user.id,
            Category.category_type == category_data.category_type,
            func.lower(Category.name) == category_data.name.lower(),
        )
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=409,
            detail="Another category with this name already exists",
        )

    # Disallow changing type when dependent records exist
    if category.category_type != category_data.category_type:
        counts = _category_with_counts(db, category)
        if (
            counts.transaction_count > 0
            or counts.budget_count > 0
            or counts.recurring_count > 0
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    "Cannot change category type while it is used by "
                    "transactions, budgets, or recurring schedules"
                ),
            )

    category.name = category_data.name
    category.category_type = category_data.category_type

    try:
        db.commit()
        db.refresh(category)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Another category with this name already exists",
        )

    return _category_with_counts(db, category)


# Delete category
@router.delete("/{category_id}", response_model=MessageResponse)
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id,
            Category.user_id == current_user.id,
        )
        .first()
    )

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found",
        )

    has_transactions = (
        db.query(Transaction.id)
        .filter(Transaction.category_id == category.id)
        .first()
        is not None
    )
    if has_transactions:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a category that has transactions",
        )

    has_recurring = (
        db.query(RecurringTransaction.id)
        .filter(RecurringTransaction.category_id == category.id)
        .first()
        is not None
    )
    if has_recurring:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a category used by recurring schedules",
        )

    try:
        db.delete(category)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a category that is still in use",
        )

    return {"message": "Category deleted successfully"}
