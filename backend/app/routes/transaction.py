
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Transaction, Category, User
from app.routes.auth import get_current_user


router = APIRouter(
    prefix="/transactions",
    tags=["Transactions"]
)


# Request schemas
class TransactionCreate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    amount_paise: int = Field(gt=0)
    transaction_type: str = Field(pattern="^(income|expense)$")
    description: str | None = Field(default=None, max_length=500)
    transaction_date: date
    category_id: int = Field(gt=0)


class TransactionUpdate(BaseModel):
    title: str = Field(min_length=2, max_length=150)
    amount_paise: int = Field(gt=0)
    transaction_type: str = Field(pattern="^(income|expense)$")
    description: str | None = Field(default=None, max_length=500)
    transaction_date: date
    category_id: int = Field(gt=0)


# Helper: validate category ownership and type
def validate_category(
    db: Session,
    category_id: int,
    user_id: int,
    transaction_type: str
):
    category = db.query(Category).filter(
        Category.id == category_id,
        Category.user_id == user_id
    ).first()

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found"
        )

    if category.category_type != transaction_type:
        raise HTTPException(
            status_code=400,
            detail="Category type does not match transaction type"
        )

    return category


# Create transaction
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_transaction(
    transaction_data: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    validate_category(
        db,
        transaction_data.category_id,
        current_user.id,
        transaction_data.transaction_type
    )

    new_transaction = Transaction(
        title=transaction_data.title.strip(),
        amount_paise=transaction_data.amount_paise,
        transaction_type=transaction_data.transaction_type,
        description=transaction_data.description,
        transaction_date=transaction_data.transaction_date,
        category_id=transaction_data.category_id,
        user_id=current_user.id
    )

    db.add(new_transaction)
    db.commit()
    db.refresh(new_transaction)

    return new_transaction


# Get transactions with optional filters
@router.get("/")
def get_transactions(
    transaction_type: str | None = Query(
        default=None,
        pattern="^(income|expense)$"
    ),
    start_date: date | None = None,
    end_date: date | None = None,
    category_id: int | None = Query(default=None, gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Transaction).options(
        joinedload(Transaction.category)
    ).filter(
        Transaction.user_id == current_user.id
    )

    if transaction_type:
        query = query.filter(
            Transaction.transaction_type == transaction_type
        )

    if start_date:
        query = query.filter(
            Transaction.transaction_date >= start_date
        )

    if end_date:
        query = query.filter(
            Transaction.transaction_date <= end_date
        )

    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400,
            detail="Start date cannot be after end date"
        )

    if category_id:
        query = query.filter(
            Transaction.category_id == category_id
        )

    return query.order_by(
        Transaction.transaction_date.desc(),
        Transaction.id.desc()
    ).all()


# Get a single transaction
@router.get("/{transaction_id}")
def get_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transaction = db.query(Transaction).options(
        joinedload(Transaction.category)
    ).filter(
        Transaction.id == transaction_id,
        Transaction.user_id == current_user.id
    ).first()

    if not transaction:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    return transaction


# Update transaction
@router.put("/{transaction_id}")
def update_transaction(
    transaction_id: int,
    transaction_data: TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.user_id == current_user.id
    ).first()

    if not transaction:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    validate_category(
        db,
        transaction_data.category_id,
        current_user.id,
        transaction_data.transaction_type
    )

    transaction.title = transaction_data.title.strip()
    transaction.amount_paise = transaction_data.amount_paise
    transaction.transaction_type = transaction_data.transaction_type
    transaction.description = transaction_data.description
    transaction.transaction_date = transaction_data.transaction_date
    transaction.category_id = transaction_data.category_id

    db.commit()
    db.refresh(transaction)

    return transaction


# Delete transaction
@router.delete("/{transaction_id}")
def delete_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.user_id == current_user.id
    ).first()

    if not transaction:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    db.delete(transaction)
    db.commit()

    return {"message": "Transaction deleted successfully"}

