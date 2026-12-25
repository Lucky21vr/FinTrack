from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import case, extract, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Category, Transaction, User
from app.routes.auth import get_current_user
from app.schemas import (
    AnalyticsSummaryResponse,
    AnalyticsTrendsResponse,
    TransactionType,
)

router = APIRouter(
    prefix="/analytics",
    tags=["Financial Analytics"],
)


def _month_bounds(year: int, month: int) -> tuple[date, date]:
    start_date = date(year, month, 1)
    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)
    return start_date, end_date


@router.get("/summary", response_model=AnalyticsSummaryResponse)
def get_financial_summary(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2020, le=2100),
    breakdown_type: TransactionType = Query(default="expense"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if (month is None) != (year is None):
        raise HTTPException(
            status_code=400,
            detail="Month and year must be provided together",
        )

    start_date = end_date = None
    if month is not None and year is not None:
        start_date, end_date = _month_bounds(year, month)

    # Single aggregation query for both income and expenses
    totals_query = db.query(
        func.coalesce(
            func.sum(
                case(
                    (
                        Transaction.transaction_type == "income",
                        Transaction.amount_paise,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("total_income"),
        func.coalesce(
            func.sum(
                case(
                    (
                        Transaction.transaction_type == "expense",
                        Transaction.amount_paise,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("total_expenses"),
    ).filter(Transaction.user_id == current_user.id)

    if start_date and end_date:
        totals_query = totals_query.filter(
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date < end_date,
        )

    totals = totals_query.one()
    total_income = int(totals.total_income or 0)
    total_expenses = int(totals.total_expenses or 0)
    balance = total_income - total_expenses
    savings_rate = (
        round((balance / total_income) * 100, 1) if total_income > 0 else 0.0
    )

    # Category-wise breakdown
    breakdown_query = (
        db.query(
            Category.id.label("category_id"),
            Category.name.label("category_name"),
            func.sum(Transaction.amount_paise).label("total_paise"),
        )
        .join(Transaction, Transaction.category_id == Category.id)
        .filter(
            Transaction.user_id == current_user.id,
            Transaction.transaction_type == breakdown_type,
        )
    )

    if start_date and end_date:
        breakdown_query = breakdown_query.filter(
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date < end_date,
        )

    category_breakdown = (
        breakdown_query.group_by(Category.id, Category.name)
        .order_by(func.sum(Transaction.amount_paise).desc())
        .all()
    )

    return {
        "period": {
            "month": month,
            "year": year,
        },
        "total_income_paise": total_income,
        "total_expenses_paise": total_expenses,
        "balance_paise": balance,
        "savings_rate": savings_rate,
        "category_breakdown": [
            {
                "category_id": item.category_id,
                "category_name": item.category_name,
                "total_paise": int(item.total_paise or 0),
            }
            for item in category_breakdown
        ],
    }


@router.get("/trends", response_model=AnalyticsTrendsResponse)
def get_monthly_trends(
    months: int = Query(default=6, ge=1, le=24),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = date.today()

    # Build ordered list of (year, month) tuples ending with current month
    period_list: list[tuple[int, int]] = []
    year = today.year
    month = today.month
    for _ in range(months):
        period_list.append((year, month))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    period_list.reverse()

    start_year, start_month = period_list[0]
    start_date = date(start_year, start_month, 1)
    _, end_date = _month_bounds(today.year, today.month)

    yr_col = extract("year", Transaction.transaction_date).label("yr")
    mo_col = extract("month", Transaction.transaction_date).label("mo")

    rows = (
        db.query(
            yr_col,
            mo_col,
            func.coalesce(
                func.sum(
                    case(
                        (
                            Transaction.transaction_type == "income",
                            Transaction.amount_paise,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("income_paise"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            Transaction.transaction_type == "expense",
                            Transaction.amount_paise,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("expenses_paise"),
        )
        .filter(
            Transaction.user_id == current_user.id,
            Transaction.transaction_date >= start_date,
            Transaction.transaction_date < end_date,
        )
        .group_by(yr_col, mo_col)
        .all()
    )

    by_period = {
        (int(row.yr), int(row.mo)): (
            int(row.income_paise or 0),
            int(row.expenses_paise or 0),
        )
        for row in rows
    }

    result = []
    for y, m in period_list:
        inc, exp = by_period.get((y, m), (0, 0))
        result.append(
            {
                "year": y,
                "month": m,
                "income_paise": inc,
                "expenses_paise": exp,
                "balance_paise": inc - exp,
            }
        )

    return {"months": result}
