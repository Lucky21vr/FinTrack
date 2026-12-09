
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database import get_db
from app.models import Budget, Category, User
from app.routes.auth import get_current_user


router = APIRouter(
    prefix="/budgets",
    tags=["Budgets"]
)


# Request schema
class BudgetCreate(BaseModel):
    amount_paise: int = Field(gt=0)
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2020, le=2100)
    category_id: int = Field(gt=0)


class BudgetUpdate(BaseModel):
    amount_paise: int = Field(gt=0)
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2020, le=2100)


# Validate category ownership and type
def validate_expense_category(
    db: Session,
    category_id: int,
    user_id: int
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

    if category.category_type != "expense":
        raise HTTPException(
            status_code=400,
            detail="Budgets can only be created for expense categories"
        )


# Create budget
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_budget(
    budget_data: BudgetCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    validate_expense_category(
        db,
        budget_data.category_id,
        current_user.id
    )

    new_budget = Budget(
        amount_paise=budget_data.amount_paise,
        month=budget_data.month,
        year=budget_data.year,
        category_id=budget_data.category_id,
        user_id=current_user.id
    )

    db.add(new_budget)

    try:
        db.commit()
        db.refresh(new_budget)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A budget already exists for this category and month"
        )

    return new_budget


# Get budgets
@router.get("/")
def get_budgets(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2020, le=2100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Budget).filter(
        Budget.user_id == current_user.id
    )

    if month is not None:
        query = query.filter(Budget.month == month)

    if year is not None:
        query = query.filter(Budget.year == year)

    return query.order_by(
        Budget.year.desc(),
        Budget.month.desc()
    ).all()


# Update budget
@router.put("/{budget_id}")
def update_budget(
    budget_id: int,
    budget_data: BudgetUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    budget = db.query(Budget).filter(
        Budget.id == budget_id,
        Budget.user_id == current_user.id
    ).first()

    if not budget:
        raise HTTPException(
            status_code=404,
            detail="Budget not found"
        )

    budget.amount_paise = budget_data.amount_paise
    budget.month = budget_data.month
    budget.year = budget_data.year

    try:
        db.commit()
        db.refresh(budget)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A budget already exists for this category and month"
        )

    return budget


# Delete budget
@router.delete("/{budget_id}")
def delete_budget(
    budget_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    budget = db.query(Budget).filter(
        Budget.id == budget_id,
        Budget.user_id == current_user.id
    ).first()

    if not budget:
        raise HTTPException(
            status_code=404,
            detail="Budget not found"
        )

    db.delete(budget)
    db.commit()

    return {"message": "Budget deleted successfully"}
