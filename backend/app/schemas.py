from datetime import date, datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
)

TransactionType = Literal["income", "expense"]
FrequencyType = Literal["weekly", "monthly", "yearly"]


# ---------- Auth / Users ----------

class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Name must contain at least 2 characters.")
        return value


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=100)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Name must contain at least 2 characters.")
        return value


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class DeleteAccountRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class MessageResponse(BaseModel):
    message: str


# ---------- Categories ----------

class CategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    category_type: TransactionType

    @field_validator("name")
    @classmethod
    def strip_and_validate_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Category name must contain at least 2 characters.")
        return value


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(CategoryBase):
    pass


class CategoryResponse(BaseModel):
    id: int
    name: str
    category_type: TransactionType
    transaction_count: int = 0
    budget_count: int = 0
    recurring_count: int = 0

    model_config = ConfigDict(from_attributes=True)


# ---------- Transactions ----------

class TransactionBase(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    amount_paise: int = Field(gt=0)
    transaction_type: TransactionType
    description: str | None = Field(default=None, max_length=500)
    transaction_date: date
    category_id: int = Field(gt=0)

    @field_validator("title")
    @classmethod
    def strip_and_validate_title(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Title must contain at least 2 characters.")
        return value

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class TransactionCreate(TransactionBase):
    pass


class TransactionUpdate(TransactionBase):
    pass


class CategoryBrief(BaseModel):
    id: int
    name: str
    category_type: TransactionType

    model_config = ConfigDict(from_attributes=True)


class TransactionResponse(BaseModel):
    id: int
    title: str
    amount_paise: int
    transaction_type: TransactionType
    description: str | None = None
    transaction_date: date
    category_id: int
    recurring_transaction_id: int | None = None
    created_at: datetime | None = None
    category: CategoryBrief | None = None

    model_config = ConfigDict(from_attributes=True)


# ---------- Budgets ----------

class BudgetCreate(BaseModel):
    amount_paise: int = Field(gt=0)
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2020, le=2100)
    category_id: int = Field(gt=0)


class BudgetUpdate(BaseModel):
    amount_paise: int = Field(gt=0)
    month: int = Field(ge=1, le=12)
    year: int = Field(ge=2020, le=2100)
    category_id: int | None = Field(default=None, gt=0)


class BudgetResponse(BaseModel):
    id: int
    amount_paise: int
    month: int
    year: int
    category_id: int

    model_config = ConfigDict(from_attributes=True)


# ---------- Recurring Transactions ----------

class RecurringTransactionCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    amount_paise: int = Field(gt=0)
    transaction_type: TransactionType
    description: str | None = Field(default=None, max_length=500)
    frequency: FrequencyType
    start_date: date
    end_date: date | None = None
    category_id: int = Field(gt=0)

    @field_validator("title")
    @classmethod
    def strip_and_validate_title(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Title must contain at least 2 characters.")
        return value

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class RecurringTransactionUpdate(RecurringTransactionCreate):
    pass


class RecurringStatusUpdate(BaseModel):
    is_active: bool


class RecurringTransactionResponse(BaseModel):
    id: int
    title: str
    amount_paise: int
    transaction_type: TransactionType
    description: str | None = None
    frequency: FrequencyType
    start_date: date
    next_due_date: date
    end_date: date | None = None
    category_id: int
    is_active: bool
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class ProcessDueResponse(BaseModel):
    message: str
    generated_count: int


# ---------- Analytics ----------

class PeriodInfo(BaseModel):
    month: int | None = None
    year: int | None = None


class CategoryBreakdownItem(BaseModel):
    category_id: int
    category_name: str
    total_paise: int


class AnalyticsSummaryResponse(BaseModel):
    period: PeriodInfo
    total_income_paise: int
    total_expenses_paise: int
    balance_paise: int
    savings_rate: float
    category_breakdown: list[CategoryBreakdownItem]


class TrendPoint(BaseModel):
    year: int
    month: int
    income_paise: int
    expenses_paise: int
    balance_paise: int


class AnalyticsTrendsResponse(BaseModel):
    months: list[TrendPoint]
