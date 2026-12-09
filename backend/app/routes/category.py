
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Category, User
from app.routes.auth import get_current_user


router = APIRouter(prefix="/categories", tags=["Categories"])


# Request schema
class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    category_type: str = Field(pattern="^(income|expense)$")


class CategoryUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    category_type: str = Field(pattern="^(income|expense)$")


# Create category
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_category(
    category_data: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    existing_category = db.query(Category).filter(
        Category.name == category_data.name.strip(),
        Category.category_type == category_data.category_type,
        Category.user_id == current_user.id
    ).first()

    if existing_category:
        raise HTTPException(
            status_code=409,
            detail="Category already exists"
        )

    new_category = Category(
        name=category_data.name.strip(),
        category_type=category_data.category_type,
        user_id=current_user.id
    )

    db.add(new_category)
    db.commit()
    db.refresh(new_category)

    return new_category


# Get all categories belonging to current user
@router.get("/")
def get_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Category).filter(
        Category.user_id == current_user.id
    ).order_by(Category.name).all()


# Update category
@router.put("/{category_id}")
def update_category(
    category_id: int,
    category_data: CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    category = db.query(Category).filter(
        Category.id == category_id,
        Category.user_id == current_user.id
    ).first()

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found"
        )

    category.name = category_data.name.strip()
    category.category_type = category_data.category_type

    db.commit()
    db.refresh(category)

    return category


# Delete category
@router.delete("/{category_id}")
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    category = db.query(Category).filter(
        Category.id == category_id,
        Category.user_id == current_user.id
    ).first()

    if not category:
        raise HTTPException(
            status_code=404,
            detail="Category not found"
        )

    if category.transactions:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a category that has transactions"
        )

    db.delete(category)
    db.commit()

    return {"message": "Category deleted successfully"}
