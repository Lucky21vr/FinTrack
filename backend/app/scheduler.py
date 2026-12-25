import logging

from apscheduler.schedulers.background import BackgroundScheduler

from app.database import SessionLocal
from app.services.recurring_service import process_due_recurring_records

logger = logging.getLogger(__name__)


def process_recurring_transactions():
    db = SessionLocal()

    try:
        generated_count = process_due_recurring_records(db)
        logger.info(
            "Recurring transaction scheduler completed. Generated: %s",
            generated_count,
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
            misfire_grace_time=3600,
        )

        scheduler.start()
        logger.info("Recurring transaction scheduler started")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown()
        logger.info("Recurring transaction scheduler stopped")
