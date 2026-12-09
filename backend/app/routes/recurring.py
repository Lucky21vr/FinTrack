
import calendar
import logging
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import RecurringTransaction, Transaction, Category, User
from app.routes.auth import get_current_user


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/recurring",
    tags=["Recurring Transactions"]
)


class RecurringTransactionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    amount_paise: int = Field(gt=0)
    transaction_type: str
    description: str | None = Field(default=None, max_length=500)
    frequency: str
    start_date: date
    end_date: date | None = None
    category_id: int


def get_next_due_date(
    current_date: date,
    frequency: str,
    start_date: date
) -> date:

    if frequency == "weekly":
        return current_date + timedelta(days=7)

    if frequency == "monthly":
        month = current_date.month + 1
        year = current_date.year

        if month > 12:
            month = 1
            year += 1

        day = min(
            start_date.day,
            calendar.monthrange(year, month)[1]
        )

        return date(year, month, day)

    if frequency == "yearly":
        year = current_date.year + 1

        day = min(
            start_date.day,
            calendar.monthrange(year, start_date.month)[1]
        )

        return date(year, start_date.month, day)

    raise ValueError("Unsupported frequency")


@router.post("/", status_code=201)
def create_recurring_transaction(
    data: RecurringTransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if data.transaction_type not in ["income", "expense"]:
        raise HTTPException(
            status_code=400,
            detail="Transaction type must be income or expense."
        )

    if data.frequency not in ["weekly", "monthly", "yearly"]:
        raise HTTPException(
            status_code=400,
            detail="Frequency must be weekly, monthly or yearly."
        )

    if data.end_date and data.end_date < data.start_date:
        raise HTTPException(
            status_code=400,
            detail="End date cannot be before start date."
        )

    category = db.query(Category).filter(
        Category.id == data.category_id,
        Category.user_id == current_user.id,
        Category.category_type == data.transaction_type
    ).first()

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found or category type does not match."
        )

    recurring = RecurringTransaction(
        title=data.title,
        amount_paise=data.amount_paise,
        transaction_type=data.transaction_type,
        description=data.description,
        frequency=data.frequency,
        start_date=data.start_date,
        next_due_date=data.start_date,
        end_date=data.end_date,
        is_active=True,
        user_id=current_user.id,
        category_id=data.category_id
    )

    try:
        db.add(recurring)
        db.commit()
        db.refresh(recurring)

    except Exception:
        db.rollback()
        logger.exception("Failed to create recurring transaction")
        raise HTTPException(
            status_code=500,
            detail="Could not create recurring transaction."
        )

    return {
        "message": "Recurring transaction created successfully.",
        "id": recurring.id,
        "title": recurring.title,
        "frequency": recurring.frequency,
        "next_due_date": recurring.next_due_date,
        "is_active": recurring.is_active
    }


@router.get("/")
def get_recurring_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    records = db.query(RecurringTransaction).filter(
        RecurringTransaction.user_id == current_user.id
    ).order_by(RecurringTransaction.next_due_date.asc()).all()

    return [
        {
            "id": item.id,
            "title": item.title,
            "amount_paise": item.amount_paise,
            "transaction_type": item.transaction_type,
            "description": item.description,
            "frequency": item.frequency,
            "start_date": item.start_date,
            "next_due_date": item.next_due_date,
            "end_date": item.end_date,
            "category_id": item.category_id,
            "is_active": item.is_active
        }
        for item in records
    ]


@router.patch("/{recurring_id}/status")
def update_recurring_status(
    recurring_id: int,
    is_active: bool,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    recurring = db.query(RecurringTransaction).filter(
        RecurringTransaction.id == recurring_id,
        RecurringTransaction.user_id == current_user.id
    ).first()

    if not recurring:
        raise HTTPException(
            status_code=404,
            detail="Recurring transaction not found."
        )

    if (
        is_active
        and recurring.end_date
        and recurring.next_due_date > recurring.end_date
    ):
        raise HTTPException(
            status_code=400,
            detail="This recurring schedule has already reached its end date."
        )

    try:
        recurring.is_active = is_active
        db.commit()

    except Exception:
        db.rollback()
        logger.exception("Failed to update recurring transaction status")
        raise HTTPException(
            status_code=500,
            detail="Could not update recurring transaction status."
        )

    return {
        "message": "Recurring transaction status updated.",
        "is_active": recurring.is_active
    }


@router.delete("/{recurring_id}")
def delete_recurring_transaction(
    recurring_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    recurring = db.query(RecurringTransaction).filter(
        RecurringTransaction.id == recurring_id,
        RecurringTransaction.user_id == current_user.id
    ).first()

    if not recurring:
        raise HTTPException(
            status_code=404,
            detail="Recurring transaction not found."
        )

    try:
        db.delete(recurring)
        db.commit()

    except Exception:
        db.rollback()
        logger.exception("Failed to delete recurring transaction")
        raise HTTPException(
            status_code=500,
            detail="Could not delete recurring transaction."
        )

    return {
        "message": "Recurring transaction deleted successfully."
    }


@router.post("/process-due")
def process_due_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    generated_count = 0

    try:
        today = date.today()

        records = db.query(RecurringTransaction).filter(
            RecurringTransaction.user_id == current_user.id,
            RecurringTransaction.is_active.is_(True),
            RecurringTransaction.next_due_date <= today
        ).all()

        for recurring in records:

            while recurring.next_due_date <= today:
                due_date = recurring.next_due_date

                if recurring.end_date and due_date > recurring.end_date:
                    recurring.is_active = False
                    break

                existing_transaction = db.query(Transaction.id).filter(
                    Transaction.recurring_transaction_id == recurring.id,
                    Transaction.transaction_date == due_date
                ).first()

                if not existing_transaction:
                    transaction = Transaction(
                        title=recurring.title,
                        amount_paise=recurring.amount_paise,
                        transaction_type=recurring.transaction_type,
                        description=recurring.description,
                        transaction_date=due_date,
                        user_id=current_user.id,
                        category_id=recurring.category_id,
                        recurring_transaction_id=recurring.id
                    )

                    db.add(transaction)
                    generated_count += 1

                next_date = get_next_due_date(
                    due_date,
                    recurring.frequency,
                    recurring.start_date
                )

                recurring.next_due_date = next_date

                if recurring.end_date and next_date > recurring.end_date:
                    recurring.is_active = False
                    break

        db.commit()

    except Exception:
        db.rollback()
        logger.exception(
            "Failed to process recurring transactions for user %s",
            current_user.id
        )
        raise HTTPException(
            status_code=500,
            detail="Could not process recurring transactions."
        )

    return {
        "message": "Due recurring transactions processed successfully.",
        "generated_count": generated_count
    }
