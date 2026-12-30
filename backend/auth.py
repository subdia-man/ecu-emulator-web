import base64
import hashlib
import hmac
import json
import secrets
import sqlite3
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "users.db"
SECRET_KEY_PATH = DATA_DIR / ".auth_secret"

# Главный администратор (только вы)
ROOT_ADMIN_EMAIL = "subdia.subdia@gmail.com"
ROOT_ADMIN_USERNAME = "subdia-man"

def _get_secret_key() -> bytes:
    if SECRET_KEY_PATH.exists():
        return SECRET_KEY_PATH.read_bytes()
    key = secrets.token_bytes(32)
    SECRET_KEY_PATH.write_bytes(key)
    return key

SECRET_KEY = _get_secret_key()
TOKEN_TTL_SEC = 60 * 60 * 24 * 30  # 30 дней

def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                created_at INTEGER NOT NULL
            )
        """)
        # Мягкая миграция, если таблица уже была создана без колонки role
        cols = [row[1] for row in conn.execute("PRAGMA table_info(users)").fetchall()]
        if "role" not in cols:
            conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'")

        # Гарантируем права админа главному аккаунту, если он уже зарегистрирован
        conn.execute(
            "UPDATE users SET role = 'admin' WHERE LOWER(email) = ? OR LOWER(username) = ?",
            (ROOT_ADMIN_EMAIL.lower(), ROOT_ADMIN_USERNAME.lower())
        )
        conn.commit()

init_db()

def _hash_password(password: str, salt: Optional[bytes] = None) -> str:
    if salt is None:
        salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"{salt.hex()}:{dk.hex()}"

def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, dk_hex = stored_hash.split(":", 1)
        expected = _hash_password(password, bytes.fromhex(salt_hex))
        return hmac.compare_digest(expected, stored_hash)
    except Exception:
        return False

def _is_root_admin(username: str, email: str) -> bool:
    return (email.strip().lower() == ROOT_ADMIN_EMAIL.lower() or
            username.strip().lower() == ROOT_ADMIN_USERNAME.lower())

def _create_token(user_id: int, username: str, email: str, role: str) -> str:
    payload = {
        "uid": user_id,
        "sub": username,
        "email": email,
        "role": role,
        "is_root": _is_root_admin(username, email),
        "exp": int(time.time()) + TOKEN_TTL_SEC
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(SECRET_KEY, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"

def decode_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        b64, sig = token.split(".", 1)
        expected_sig = hmac.new(SECRET_KEY, b64.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None
        padded = b64 + "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None

def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[Dict[str, Any]]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization[7:].strip()
    return decode_token(token)

def require_admin(user: Optional[Dict[str, Any]] = Depends(get_optional_user)) -> Dict[str, Any]:
    if not user or user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Требуются права администратора")
    return user

def require_root_admin(user: Optional[Dict[str, Any]] = Depends(get_optional_user)) -> Dict[str, Any]:
    if not user or not user.get("is_root"):
        raise HTTPException(status_code=403, detail="Назначать администраторов может только главный администратор")
    return user

class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str

class LoginRequest(BaseModel):
    login: str
    password: str

class SetRoleRequest(BaseModel):
    user_id: int
    role: str  # 'user' | 'admin'

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.post("/register")
def register_user(req: RegisterRequest):
    username = req.username.strip()
    email = req.email.strip().lower()
    password = req.password

    if len(username) < 3 or len(username) > 24:
        raise HTTPException(status_code=400, detail="Логин должен быть от 3 до 24 символов")
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="Некорректный формат Email")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Пароль должен содержать минимум 6 символов")

    role = "admin" if _is_root_admin(username, email) else "user"
    pwd_hash = _hash_password(password)
    now_ts = int(time.time())

    try:
        with sqlite3.connect(DB_PATH) as conn:
            cur = conn.execute(
                "INSERT INTO users (username, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
                (username, email, pwd_hash, role, now_ts)
            )
            user_id = cur.lastrowid
            conn.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Пользователь с таким логином или Email уже существует")

    token = _create_token(user_id, username, email, role)
    return {
        "ok": True,
        "token": token,
        "user": {
            "id": user_id,
            "username": username,
            "email": email,
            "role": role,
            "is_root": _is_root_admin(username, email)
        }
    }

@router.post("/login")
def login_user(req: LoginRequest):
    login_val = req.login.strip()
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT id, username, email, password_hash, role FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?",
            (login_val.lower(), login_val.lower())
        ).fetchone()

        if not row or not _verify_password(req.password, row[3]):
            raise HTTPException(status_code=401, detail="Неверный логин/email или пароль")

        user_id, username, email, _, role = row
        if _is_root_admin(username, email) and role != "admin":
            role = "admin"
            conn.execute("UPDATE users SET role = 'admin' WHERE id = ?", (user_id,))
            conn.commit()

    token = _create_token(user_id, username, email, role)
    return {
        "ok": True,
        "token": token,
        "user": {
            "id": user_id,
            "username": username,
            "email": email,
            "role": role,
            "is_root": _is_root_admin(username, email)
        }
    }

@router.get("/me")
def get_me(user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Не авторизован")
    # Перечитываем актуальную роль из БД на случай, если её изменили
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute("SELECT id, username, email, role FROM users WHERE id = ?", (user["uid"],)).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Пользователь не найден")

    return {
        "ok": True,
        "user": {
            "id": row[0],
            "username": row[1],
            "email": row[2],
            "role": row[3],
            "is_root": _is_root_admin(row[1], row[2])
        }
    }

@router.get("/users")
def list_users(admin: Dict[str, Any] = Depends(require_admin)) -> List[Dict[str, Any]]:
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT id, username, email, role, created_at FROM users ORDER BY id ASC"
        ).fetchall()
    return [
        {
            "id": r[0],
            "username": r[1],
            "email": r[2],
            "role": r[3],
            "is_root": _is_root_admin(r[1], r[2]),
            "created_at": r[4]
        }
        for r in rows
    ]

@router.post("/set_role")
def set_user_role(req: SetRoleRequest, root_admin: Dict[str, Any] = Depends(require_root_admin)):
    if req.role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Недопустимая роль (ожидается user или admin)")

    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute("SELECT username, email FROM users WHERE id = ?", (req.user_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Пользователь не найден")
        if _is_root_admin(row[0], row[1]) and req.role != "admin":
            raise HTTPException(status_code=400, detail="Нельзя снять права с главного администратора")

        conn.execute("UPDATE users SET role = ? WHERE id = ?", (req.role, req.user_id))
        conn.commit()

    return {"ok": True, "user_id": req.user_id, "role": req.role}
