
import csv
import io
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Transaction, Category, User
from app.routes.auth import get_current_user

router = APIRouter(prefix="/transactions", tags=["CSV Import/Export"])


@router.get("/export/csv")
def export_transactions_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    transactions = (
        db.query(Transaction)
        .filter(Transaction.user_id == current_user.id)
        .order_by(Transaction.transaction_date.desc())
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "title",
        "amount_paise",
        "transaction_type",
        "description",
        "transaction_date",
        "category_id"
    ])

    for transaction in transactions:
        writer.writerow([
            transaction.title,
            transaction.amount_paise,
            transaction.transaction_type,
            transaction.description or "",
            transaction.transaction_date.isoformat(),
            transaction.category_id
        ])

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=fintrack_transactions.csv"
        }
    )


@router.post("/import/csv")
def import_transactions_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file."
        )

    try:
        content = file.file.read().decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=400,
            detail="CSV file must use UTF-8 encoding."
        )

    reader = csv.DictReader(io.StringIO(content))

    required_columns = {
        "title",
        "amount_paise",
        "transaction_type",
        "description",
        "transaction_date",
        "category_id"
    }

    if not reader.fieldnames or not required_columns.issubset(
        set(reader.fieldnames)
    ):
        raise HTTPException(
            status_code=400,
            detail="CSV is missing one or more required columns."
        )

    rows = list(reader)

    if not rows:
        raise HTTPException(
            status_code=400,
            detail="CSV file contains no transactions."
        )

    if len(rows) > 1000:
        raise HTTPException(
            status_code=400,
            detail="Maximum 1000 transactions can be imported at once."
        )

    imported_count = 0

    try:
        for row_number, row in enumerate(rows, start=2):
            title = (row.get("title") or "").strip()
            description = (row.get("description") or "").strip()
            transaction_type = (
                row.get("transaction_type") or ""
            ).strip().lower()

            if not title or len(title) > 150:
                raise ValueError(
                    f"Row {row_number}: Invalid transaction title."
                )

            if transaction_type not in ["income", "expense"]:
                raise ValueError(
                    f"Row {row_number}: Type must be income or expense."
                )

            amount_paise = int(row["amount_paise"])
            if amount_paise <= 0:
                raise ValueError(
                    f"Row {row_number}: Amount must be positive."
                )

            if len(description) > 500:
                raise ValueError(
                    f"Row {row_number}: Description is too long."
                )

            transaction_date = date.fromisoformat(
                row["transaction_date"].strip()
            )

            category_id = int(row["category_id"])

            category = db.query(Category).filter(
                Category.id == category_id,
                Category.user_id == current_user.id,
                Category.category_type == transaction_type
            ).first()

            if not category:
                raise ValueError(
                    f"Row {row_number}: Invalid category ID or category type."
                )

            transaction = Transaction(
                title=title,
                amount_paise=amount_paise,
                transaction_type=transaction_type,
                description=description or None,
                transaction_date=transaction_date,
                category_id=category_id,
                user_id=current_user.id
            )

            db.add(transaction)
            imported_count += 1

        db.commit()

    except (ValueError, TypeError, KeyError) as error:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="CSV import failed. No transactions were imported."
        )

    return {
        "message": "CSV imported successfully.",
        "imported_count": imported_count
    }
