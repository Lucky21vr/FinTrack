
import calendar
import logging
from datetime import date, timedelta

from apscheduler.schedulers.background import BackgroundScheduler

from app.database import SessionLocal
from app.models import RecurringTransaction, Transaction


logger = logging.getLogger(__name__)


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


def process_recurring_transactions():
    db = SessionLocal()
    today = date.today()

    try:
        records = db.query(RecurringTransaction).filter(
            RecurringTransaction.is_active.is_(True),
            RecurringTransaction.next_due_date <= today
        ).all()

        generated_count = 0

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
                        user_id=recurring.user_id,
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

        logger.info(
            "Recurring transaction scheduler completed. Generated: %s",
            generated_count
        )

    except Exception:
        db.rollback()
        logger.exception("Recurring transaction scheduler failed")

    finally:
        db.close()


scheduler = BackgroundScheduler()


def start_scheduler():
    if not scheduler.running:
        scheduler.add_job(
            process_recurring_transactions,
            trigger="cron",
            hour=0,
            minute=5,
            id="recurring_transactions",
            replace_existing=True,
            max_instances=1,
            coalesce=True,
            misfire_grace_time=3600
        )

        scheduler.start()
        logger.info("Recurring transaction scheduler started")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown()
        logger.info("Recurring transaction scheduler stopped")
