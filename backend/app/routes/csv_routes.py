import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.database import get_db
from app.models import Category, Transaction, User
from app.routes.auth import get_current_user

router = APIRouter(prefix="/transactions", tags=["CSV Import/Export"])

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _sanitize_csv_cell(value: str) -> str:
    """Neutralize spreadsheet formula injection in exported CSV cells."""
    if value and value.startswith(FORMULA_PREFIXES):
        return f"'{value}"
    return value


@router.get("/export/csv")
def export_transactions_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    transactions = (
        db.query(Transaction)
        .options(joinedload(Transaction.category))
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow(
        [
            "title",
            "amount_paise",
            "transaction_type",
            "description",
            "transaction_date",
            "category_id",
            "category_name",
        ]
    )

    for tx in transactions:
        writer.writerow(
            [
                _sanitize_csv_cell(tx.title),
                tx.amount_paise,
                tx.transaction_type,
                _sanitize_csv_cell(tx.description or ""),
                tx.transaction_date.isoformat(),
                tx.category_id,
                _sanitize_csv_cell(tx.category.name if tx.category else ""),
            ]
        )

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": "attachment; filename=fintrack_transactions.csv"
        },
    )


@router.post("/import/csv")
def import_transactions_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file.",
        )

    raw_bytes = file.file.read(settings.MAX_CSV_UPLOAD_BYTES + 1)
    if len(raw_bytes) > settings.MAX_CSV_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="CSV file is too large. Maximum allowed size is 2 MB.",
        )

    try:
        content = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=400,
            detail="CSV file must use UTF-8 encoding.",
        )

    reader = csv.DictReader(io.StringIO(content))
    fieldnames = {name.strip() for name in (reader.fieldnames or []) if name}

    base_required = {
        "title",
        "amount_paise",
        "transaction_type",
        "transaction_date",
    }
    has_category_col = "category_id" in fieldnames or "category_name" in fieldnames

    if not fieldnames or not base_required.issubset(fieldnames) or not has_category_col:
        raise HTTPException(
            status_code=400,
            detail=(
                "CSV must contain title, amount_paise, transaction_type, "
                "transaction_date, and either category_id or category_name."
            ),
        )

    rows = list(reader)

    if not rows:
        raise HTTPException(
            status_code=400,
            detail="CSV file contains no transactions.",
        )

    if len(rows) > settings.MAX_CSV_IMPORT_ROWS:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {settings.MAX_CSV_IMPORT_ROWS} transactions can be imported at once.",
        )

    # Prefetch all categories belonging to the user in one query (no N+1)
    user_categories = (
        db.query(Category).filter(Category.user_id == current_user.id).all()
    )
    categories_by_id = {cat.id: cat for cat in user_categories}
    categories_by_name_type = {
        (cat.name.strip().lower(), cat.category_type): cat
        for cat in user_categories
    }

    imported_count = 0

    try:
        for row_number, row in enumerate(rows, start=2):
            title = (row.get("title") or "").strip()
            description = (row.get("description") or "").strip()
            transaction_type = (
                row.get("transaction_type") or ""
            ).strip().lower()

            if len(title) < 2 or len(title) > 150:
                raise ValueError(
                    f"Row {row_number}: Title must be between 2 and 150 characters."
                )

            if transaction_type not in ("income", "expense"):
                raise ValueError(
                    f"Row {row_number}: Type must be income or expense."
                )

            raw_amount = (row.get("amount_paise") or "").strip()
            amount_paise = int(raw_amount)
            if amount_paise <= 0:
                raise ValueError(
                    f"Row {row_number}: Amount must be positive."
                )

            if len(description) > 500:
                raise ValueError(
                    f"Row {row_number}: Description exceeds 500 characters."
                )

            transaction_date = date.fromisoformat(
                (row.get("transaction_date") or "").strip()
            )

            category = None
            raw_cat_id = (row.get("category_id") or "").strip()
            raw_cat_name = (row.get("category_name") or "").strip()

            if raw_cat_id:
                try:
                    cat_id = int(raw_cat_id)
                except ValueError:
                    raise ValueError(
                        f"Row {row_number}: Invalid category ID '{raw_cat_id}'."
                    )
                candidate = categories_by_id.get(cat_id)
                if candidate and candidate.category_type == transaction_type:
                    category = candidate

            if category is None and raw_cat_name:
                category = categories_by_name_type.get(
                    (raw_cat_name.lower(), transaction_type)
                )

            if category is None:
                raise ValueError(
                    f"Row {row_number}: Matching {transaction_type} category not found."
                )

            db.add(
                Transaction(
                    title=title,
                    amount_paise=amount_paise,
                    transaction_type=transaction_type,
                    description=description or None,
                    transaction_date=transaction_date,
                    category_id=category.id,
                    user_id=current_user.id,
                )
            )
            imported_count += 1

        db.commit()

    except (ValueError, TypeError, KeyError) as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="CSV import failed. No transactions were imported.",
        )

    return {
        "message": "CSV imported successfully.",
        "imported_count": imported_count,
    }
