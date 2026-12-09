
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Transaction, Category, User
from app.routes.auth import get_current_user


router = APIRouter(
    prefix="/analytics",
    tags=["Financial Analytics"]
)


@router.get("/summary")
def get_financial_summary(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2020, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if (month is None) != (year is None):
        raise HTTPException(
            status_code=400,
            detail="Month and year must be provided together"
        )

    query = db.query(Transaction).filter(
        Transaction.user_id == current_user.id
    )

    if month is not None and year is not None:
        start_date = date(year, month, 1)

        if month == 12:
            end_date = date(year + 1, 1, 1)
        else:
            end_date = date(year, month + 1, 1)

        query = query.filter(
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date < end_date
        )

    # Calculate total income
    total_income = query.filter(
        Transaction.transaction_type == "income"
    ).with_entities(
        func.coalesce(func.sum(Transaction.amount_paise), 0)
    ).scalar()

    # Calculate total expenses
    total_expenses = query.filter(
        Transaction.transaction_type == "expense"
    ).with_entities(
        func.coalesce(func.sum(Transaction.amount_paise), 0)
    ).scalar()

    # Calculate balance
    balance = total_income - total_expenses

    # Category-wise expense breakdown
    category_breakdown = db.query(
        Category.id.label("category_id"),
        Category.name.label("category_name"),
        func.sum(Transaction.amount_paise).label("total_paise")
    ).join(
        Transaction,
        Transaction.category_id == Category.id
    ).filter(
        Transaction.user_id == current_user.id,
        Transaction.transaction_type == "expense"
    )

    if month is not None and year is not None:
        category_breakdown = category_breakdown.filter(
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date < end_date
        )

    category_breakdown = category_breakdown.group_by(
        Category.id,
        Category.name
    ).order_by(
        func.sum(Transaction.amount_paise).desc()
    ).all()

    return {
        "period": {
            "month": month,
            "year": year
        },
        "total_income_paise": total_income,
        "total_expenses_paise": total_expenses,
        "balance_paise": balance,
        "category_breakdown": [
            {
                "category_id": item.category_id,
                "category_name": item.category_name,
                "total_paise": item.total_paise
            }
            for item in category_breakdown
        ]
    }
