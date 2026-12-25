import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Category, RecurringTransaction, User
from app.routes.auth import get_current_user
from app.schemas import (
    MessageResponse,
    ProcessDueResponse,
    RecurringStatusUpdate,
    RecurringTransactionCreate,
    RecurringTransactionResponse,
    RecurringTransactionUpdate,
)
from app.services.recurring_service import process_due_recurring_records

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/recurring",
    tags=["Recurring Transactions"],
)


def _validate_recurring_category(
    db: Session,
    category_id: int,
    user_id: int,
    transaction_type: str,
) -> Category:
    category = (
        db.query(Category)
        .filter(
            Category.id == category_id,
            Category.user_id == user_id,
            Category.category_type == transaction_type,
        )
        .first()
    )
    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found or category type does not match.",
        )
    return category


@router.post(
    "/",
    response_model=RecurringTransactionResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_recurring_transaction(
    data: RecurringTransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.end_date and data.end_date < data.start_date:
        raise HTTPException(
            status_code=400,
            detail="End date cannot be before start date.",
        )

    _validate_recurring_category(
        db, data.category_id, current_user.id, data.transaction_type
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
        category_id=data.category_id,
    )

    db.add(recurring)
    db.commit()
    db.refresh(recurring)

    return recurring


@router.get("/", response_model=list[RecurringTransactionResponse])
def get_recurring_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(RecurringTransaction)
        .filter(RecurringTransaction.user_id == current_user.id)
        .order_by(RecurringTransaction.next_due_date.asc())
        .all()
    )


@router.put("/{recurring_id}", response_model=RecurringTransactionResponse)
def update_recurring_transaction(
    recurring_id: int,
    data: RecurringTransactionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    recurring = (
        db.query(RecurringTransaction)
        .filter(
            RecurringTransaction.id == recurring_id,
            RecurringTransaction.user_id == current_user.id,
        )
        .first()
    )

    if not recurring:
        raise HTTPException(
            status_code=404,
            detail="Recurring transaction not found.",
        )

    if data.end_date and data.end_date < data.start_date:
        raise HTTPException(
            status_code=400,
            detail="End date cannot be before start date.",
        )

    _validate_recurring_category(
        db, data.category_id, current_user.id, data.transaction_type
    )

    schedule_changed = (
        recurring.start_date != data.start_date
        or recurring.frequency != data.frequency
    )

    recurring.title = data.title
    recurring.amount_paise = data.amount_paise
    recurring.transaction_type = data.transaction_type
    recurring.description = data.description
    recurring.frequency = data.frequency
    recurring.start_date = data.start_date
    recurring.end_date = data.end_date
    recurring.category_id = data.category_id

    if schedule_changed:
        recurring.next_due_date = max(data.start_date, recurring.next_due_date)
    if recurring.end_date and recurring.next_due_date > recurring.end_date:
        recurring.is_active = False

    db.commit()
    db.refresh(recurring)

    return recurring


@router.patch(
    "/{recurring_id}/status",
    response_model=RecurringTransactionResponse,
)
def update_recurring_status(
    recurring_id: int,
    body: RecurringStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    recurring = (
        db.query(RecurringTransaction)
        .filter(
            RecurringTransaction.id == recurring_id,
            RecurringTransaction.user_id == current_user.id,
        )
        .first()
    )

    if not recurring:
        raise HTTPException(
            status_code=404,
            detail="Recurring transaction not found.",
        )

    if (
        body.is_active
        and recurring.end_date
        and recurring.next_due_date > recurring.end_date
    ):
        raise HTTPException(
            status_code=400,
            detail="This recurring schedule has already reached its end date.",
        )

    recurring.is_active = body.is_active
    db.commit()
    db.refresh(recurring)

    return recurring


@router.delete("/{recurring_id}", response_model=MessageResponse)
def delete_recurring_transaction(
    recurring_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    recurring = (
        db.query(RecurringTransaction)
        .filter(
            RecurringTransaction.id == recurring_id,
            RecurringTransaction.user_id == current_user.id,
        )
        .first()
    )

    if not recurring:
        raise HTTPException(
            status_code=404,
            detail="Recurring transaction not found.",
        )

    db.delete(recurring)
    db.commit()

    return {"message": "Recurring transaction deleted successfully."}


@router.post("/process-due", response_model=ProcessDueResponse)
def process_due_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        generated_count = process_due_recurring_records(
            db, user_id=current_user.id
        )
    except Exception:
        db.rollback()
        logger.exception(
            "Failed to process recurring transactions for user %s",
            current_user.id,
        )
        raise HTTPException(
            status_code=500,
            detail="Could not process recurring transactions.",
        )

    return {
        "message": "Due recurring transactions processed successfully.",
        "generated_count": generated_count,
    }
