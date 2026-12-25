from datetime import datetime, timedelta, timezone
from uuid import uuid4

from jose import jwt
from pwdlib import PasswordHash

from app.config import settings


# Password hashing using Argon2
password_hash = PasswordHash.recommended()

# Precomputed dummy hash to equalize timing when a login email does not exist.
DUMMY_HASH = password_hash.hash("fintrack-dummy-password-for-timing")

ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    """Convert a plain password into a secure hash."""
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Check whether the entered password matches the stored hash."""
    try:
        return password_hash.verify(plain_password, hashed_password)
    except Exception:
        return False


def create_access_token(user_id: int) -> str:
    """Generate a JWT access token for an authenticated user."""
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    payload = {
        "sub": str(user_id),
        "iat": int(now.timestamp()),
        "jti": uuid4().hex,
        "exp": expire,
    }

    return jwt.encode(payload, settings.SECRET_KEY, algorithm=ALGORITHM)
