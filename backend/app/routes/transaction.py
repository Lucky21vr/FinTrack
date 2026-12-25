from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Category, Transaction, User
from app.routes.auth import get_current_user
from app.schemas import (
    MessageResponse,
    TransactionCreate,
    TransactionResponse,
    TransactionType,
    TransactionUpdate,
)

router = APIRouter(
    prefix="/transactions",
    tags=["Transactions"],
)


# Helper: validate category ownership and type
def validate_category(
    db: Session,
    category_id: int,
    user_id: int,
    transaction_type: str,
):
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id,
            Category.user_id == user_id,
        )
        .first()
    )

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found",
        )

    if category.category_type != transaction_type:
        raise HTTPException(
            status_code=400,
            detail="Category type does not match transaction type",
        )

    return category


# Create transaction
@router.post(
    "/",
    response_model=TransactionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_transaction(
    transaction_data: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    category = validate_category(
        db,
        transaction_data.category_id,
        current_user.id,
        transaction_data.transaction_type,
    )

    new_transaction = Transaction(
        title=transaction_data.title,
        amount_paise=transaction_data.amount_paise,
        transaction_type=transaction_data.transaction_type,
        description=transaction_data.description,
        transaction_date=transaction_data.transaction_date,
        category_id=category.id,
        user_id=current_user.id,
    )

    db.add(new_transaction)
    db.commit()
    db.refresh(new_transaction)

    return (
        db.query(Transaction)
        .options(joinedload(Transaction.category))
        .filter(Transaction.id == new_transaction.id)
        .first()
    )


# Get transactions with optional filters and pagination
@router.get("/", response_model=list[TransactionResponse])
def get_transactions(
    response: Response,
    transaction_type: TransactionType | None = Query(default=None),
    start_date: date | None = None,
    end_date: date | None = None,
    category_id: int | None = Query(default=None, gt=0),
    search: str | None = Query(default=None, max_length=150),
    limit: int | None = Query(default=None, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="Start date cannot be after end date",
        )

    base_query = db.query(Transaction).filter(
        Transaction.user_id == current_user.id
    )

    if transaction_type:
        base_query = base_query.filter(
            Transaction.transaction_type == transaction_type
        )

    if start_date:
        base_query = base_query.filter(
            Transaction.transaction_date >= start_date
        )

    if end_date:
        base_query = base_query.filter(
            Transaction.transaction_date <= end_date
        )

    if category_id:
        base_query = base_query.filter(
            Transaction.category_id == category_id
        )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        base_query = base_query.filter(
            or_(
                Transaction.title.ilike(pattern),
                Transaction.description.ilike(pattern),
            )
        )

    total_count = base_query.count()
    response.headers["X-Total-Count"] = str(total_count)

    query = (
        base_query.options(joinedload(Transaction.category)).order_by(
            Transaction.transaction_date.desc(),
            Transaction.id.desc(),
        )
    )

    if offset:
        query = query.offset(offset)
    if limit is not None:
        query = query.limit(limit)

    return query.all()


# Get a single transaction
@router.get("/{transaction_id}", response_model=TransactionResponse)
def get_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = (
        db.query(Transaction)
        .options(joinedload(Transaction.category))
        .filter(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id,
        )
        .first()
    )

    if not transaction:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found",
        )

    return transaction


# Update transaction
@router.put("/{transaction_id}", response_model=TransactionResponse)
def update_transaction(
    transaction_id: int,
    transaction_data: TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = (
        db.query(Transaction)
        .filter(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id,
        )
        .first()
    )

    if not transaction:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found",
        )

    validate_category(
        db,
        transaction_data.category_id,
        current_user.id,
        transaction_data.transaction_type,
    )

    transaction.title = transaction_data.title
    transaction.amount_paise = transaction_data.amount_paise
    transaction.transaction_type = transaction_data.transaction_type
    transaction.description = transaction_data.description
    transaction.transaction_date = transaction_data.transaction_date
    transaction.category_id = transaction_data.category_id

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=(
                "Another transaction from the same recurring schedule "
                "already exists on that date"
            ),
        )

    return (
        db.query(Transaction)
        .options(joinedload(Transaction.category))
        .filter(Transaction.id == transaction.id)
        .first()
    )


# Delete transaction
@router.delete("/{transaction_id}", response_model=MessageResponse)
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transaction = (
        db.query(Transaction)
        .filter(
            Transaction.id == transaction_id,
            Transaction.user_id == current_user.id,
        )
        .first()
    )

    if not transaction:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found",
        )

    db.delete(transaction)
    db.commit()

    return {"message": "Transaction deleted successfully"}
