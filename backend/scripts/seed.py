"""Creates a demo user so you can log in immediately.

Usage (with the db container running and migrations applied):
    .venv\\Scripts\\python -m scripts.seed
"""

from sqlalchemy import select

from app.core.security import hash_password
from app.db.models import User
from app.db.session import SyncSessionLocal

DEMO_EMAIL = "demo@studypilot.app"
DEMO_PASSWORD = "demo12345"


def main() -> None:
    with SyncSessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == DEMO_EMAIL))
        if existing:
            print(f"Demo user already exists: {DEMO_EMAIL}")
            return
        db.add(User(email=DEMO_EMAIL, password_hash=hash_password(DEMO_PASSWORD), name="Demo Student"))
        db.commit()
        print(f"Created demo user -> email: {DEMO_EMAIL}  password: {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
