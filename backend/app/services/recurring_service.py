import calendar
import logging
from datetime import date, timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import RecurringTransaction, Transaction

logger = logging.getLogger(__name__)


def get_next_due_date(
    current_date: date,
    frequency: str,
    start_date: date,
) -> date:
    if frequency == "weekly":
        return current_date + timedelta(days=7)

    if frequency == "monthly":
        month = current_date.month + 1
        year = current_date.year

        if month > 12:
            month = 1
            year += 1

        day = min(start_date.day, calendar.monthrange(year, month)[1])
        return date(year, month, day)

    if frequency == "yearly":
        year = current_date.year + 1
        day = min(start_date.day, calendar.monthrange(year, start_date.month)[1])
        return date(year, start_date.month, day)

    raise ValueError(f"Unsupported frequency: {frequency}")


def process_due_recurring_records(
    db: Session,
    *,
    user_id: int | None = None,
    as_of: date | None = None,
) -> int:
    """Generate due transactions for active recurring schedules.

    Uses per-occurrence savepoints so concurrent scheduler + manual triggers
    do not roll back the entire batch on unique constraint collisions.
    """
    today = as_of or date.today()

    query = db.query(RecurringTransaction).filter(
        RecurringTransaction.is_active.is_(True),
        RecurringTransaction.next_due_date <= today,
    )

    if user_id is not None:
        query = query.filter(RecurringTransaction.user_id == user_id)

    records = query.all()
    generated_count = 0

    for recurring in records:
        while recurring.next_due_date <= today:
            due_date = recurring.next_due_date

            if recurring.end_date and due_date > recurring.end_date:
                recurring.is_active = False
                break

            existing_id = (
                db.query(Transaction.id)
                .filter(
                    Transaction.recurring_transaction_id == recurring.id,
                    Transaction.transaction_date == due_date,
                )
                .first()
            )

            if not existing_id:
                try:
                    with db.begin_nested():
                        transaction = Transaction(
                            title=recurring.title,
                            amount_paise=recurring.amount_paise,
                            transaction_type=recurring.transaction_type,
                            description=recurring.description,
                            transaction_date=due_date,
                            user_id=recurring.user_id,
                            category_id=recurring.category_id,
                            recurring_transaction_id=recurring.id,
                        )
                        db.add(transaction)
                        db.flush()
                    generated_count += 1
                except IntegrityError:
                    # Another worker/request created this occurrence first.
                    logger.info(
                        "Skipping duplicate recurring occurrence: schedule=%s date=%s",
                        recurring.id,
                        due_date,
                    )

            next_date = get_next_due_date(
                due_date,
                recurring.frequency,
                recurring.start_date,
            )
            recurring.next_due_date = next_date

            if recurring.end_date and next_date > recurring.end_date:
                recurring.is_active = False
                break

    db.commit()
    return generated_count
