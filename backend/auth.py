import base64
import hashlib
import hmac
import json
import os
import secrets
import smtplib
import sqlite3
import time
from email.message import EmailMessage
from pathlib import Path
from typing import Any, Optional

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "users.db"
SECRET_KEY_PATH = DATA_DIR / ".auth_secret"

# Главный администратор
ROOT_ADMIN_EMAIL = "subdia.subdia@gmail.com"
ROOT_ADMIN_USERNAME = "subdia"

ENV_PATH = BASE_DIR / ".env"
if ENV_PATH.exists():
    for line in ENV_PATH.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ[k.strip()] = v.strip().strip('"').strip("'")

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com").replace("https://", "").replace("http://", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "465").strip())
SMTP_USER = os.getenv("SMTP_USER", "subdia.subdia@gmail.com").strip()
SMTP_PASS = os.getenv("SMTP_PASS", "").replace(" ", "").strip()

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
        conn.execute("""
            CREATE TABLE IF NOT EXISTS pending_registrations (
                email TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                code TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                last_sent_at INTEGER NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS password_resets (
                email TEXT PRIMARY KEY,
                code TEXT NOT NULL,
                expires_at INTEGER NOT NULL,
                last_sent_at INTEGER NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0
            )
        """)

        cols = [row[1] for row in conn.execute("PRAGMA table_info(users)").fetchall()]
        if "role" not in cols:
            conn.execute(
                "ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'"
            )

        conn.execute(
            "UPDATE users SET role = 'admin' WHERE LOWER(email) = ? OR LOWER(username) = ?",
            (ROOT_ADMIN_EMAIL.lower(), ROOT_ADMIN_USERNAME.lower()),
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
    return (
        email.strip().lower() == ROOT_ADMIN_EMAIL.lower()
        or username.strip().lower() == ROOT_ADMIN_USERNAME.lower()
    )


def _create_token(user_id: int, username: str, email: str, role: str) -> str:
    payload = {
        "uid": user_id,
        "sub": username,
        "email": email,
        "role": role,
        "is_root": _is_root_admin(username, email),
        "exp": int(time.time()) + TOKEN_TTL_SEC,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(SECRET_KEY, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def decode_token(token: str) -> Optional[dict[str, Any]]:
    try:
        b64, sig = token.split(".", 1)
        expected_sig = hmac.new(
            SECRET_KEY, b64.encode("ascii"), hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None
        padded = b64 + "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def get_optional_user(
    authorization: Optional[str] = Header(default=None),
) -> Optional[dict[str, Any]]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization[7:].strip()
    return decode_token(token)


def require_admin(
    user: Optional[dict[str, Any]] = Depends(get_optional_user),
) -> dict[str, Any]:
    if not user or user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Требуются права администратора")
    return user


def require_root_admin(
    user: Optional[dict[str, Any]] = Depends(get_optional_user),
) -> dict[str, Any]:
    if not user or not user.get("is_root"):
        raise HTTPException(
            status_code=403,
            detail="Назначать администраторов может только главный администратор",
        )
    return user


def _send_verification_email(to_email: str, username: str, code: str) -> bool:
    if not SMTP_PASS:
        print(f"\n[MAIL-DEV] Код подтверждения для {username} ({to_email}): {code}\n")
        return True

    msg = EmailMessage()
    msg["Subject"] = f"ECU-EMULATOR.RU — Код подтверждения регистрации: {code}"
    msg["From"] = f"ECU Emulator <{SMTP_USER}>"
    msg["To"] = to_email
    msg.set_content(
        f"Здравствуйте, {username}!\n\n"
        f"Ваш шестизначный код для завершения регистрации на портале ECU-EMULATOR.RU:\n\n"
        f"    {code}\n\n"
        f"Код действителен в течение 10 минут.\n"
        f"Если вы не регистрировались на сайте, просто проигнорируйте это письмо."
    )

    try:
        if SMTP_PORT == 465:
            server = smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=15)
        else:
            server = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15)
            server.ehlo()
            server.starttls()
            server.ehlo()

        with server:
            server.login(SMTP_USER, SMTP_PASS)
            server.send_message(msg)
        return True
    except Exception as e:
        print(f"[SMTP ERROR] Не удалось отправить письмо на {to_email}: {e}")
        return False


class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    password_confirm: Optional[str] = None


class VerifyCodeRequest(BaseModel):
    email: str
    code: str


class LoginRequest(BaseModel):
    login: str
    password: str


class SetRoleRequest(BaseModel):
    user_id: int
    role: str


router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register")
def register_user(req: RegisterRequest):
    username = req.username.strip()
    email = req.email.strip().lower()
    password = req.password

    if len(username) < 3 or len(username) > 24:
        raise HTTPException(
            status_code=400, detail="Логин должен быть от 3 до 24 символов"
        )
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="Некорректный формат Email")
    if len(password) < 6:
        raise HTTPException(
            status_code=400, detail="Пароль должен содержать минимум 6 символов"
        )

    if req.password_confirm is not None and password != req.password_confirm:
        raise HTTPException(
            status_code=400, detail="Введённые пароли не совпадают"
    )

    
    now_ts = int(time.time())

    with sqlite3.connect(DB_PATH) as conn:
        exists = conn.execute(
            "SELECT 1 FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?",
            (username.lower(), email),
        ).fetchone()
        if exists:
            raise HTTPException(
                status_code=409,
                detail="Пользователь с таким логином или Email уже зарегистрирован",
            )

        pend = conn.execute(
            "SELECT last_sent_at FROM pending_registrations WHERE email = ?", (email,)
        ).fetchone()
        if pend and (now_ts - pend[0]) < 60:
            wait_sec = 60 - (now_ts - pend[0])
            raise HTTPException(
                status_code=429,
                detail=f"Код уже отправлен. Повторная отправка через {wait_sec} сек.",
            )

        code = f"{secrets.randbelow(900000) + 100000}"
        pwd_hash = _hash_password(password)

        conn.execute(
            """
            INSERT INTO pending_registrations (email, username, password_hash, code, expires_at, last_sent_at, attempts)
            VALUES (?, ?, ?, ?, ?, ?, 0)
            ON CONFLICT(email) DO UPDATE SET
                username = excluded.username,
                password_hash = excluded.password_hash,
                code = excluded.code,
                expires_at = excluded.expires_at,
                last_sent_at = excluded.last_sent_at,
                attempts = 0
        """,
            (email, username, pwd_hash, code, now_ts + 600, now_ts),
        )
        conn.commit()

    if not _send_verification_email(email, username, code):
        raise HTTPException(
            status_code=500,
            detail="Ошибка отправки письма с кодом. Проверьте Email или настройки SMTP.",
        )

    return {
        "ok": True,
        "step": "verify_code",
        "email": email,
        "dev_hint": not bool(SMTP_PASS),
    }


@router.post("/verify_code")
def verify_registration_code(req: VerifyCodeRequest):
    email = req.email.strip().lower()
    code = req.code.strip()
    now_ts = int(time.time())

    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT username, password_hash, code, expires_at, attempts FROM pending_registrations WHERE email = ?",
            (email,),
        ).fetchone()

        if not row:
            raise HTTPException(
                status_code=400,
                detail="Заявка на регистрацию не найдена. Заполните форму заново.",
            )

        username, pwd_hash, real_code, expires_at, attempts = row

        if now_ts > expires_at:
            conn.execute("DELETE FROM pending_registrations WHERE email = ?", (email,))
            conn.commit()
            raise HTTPException(
                status_code=400,
                detail="Срок действия кода истёк (10 мин). Запросите код повторно.",
            )

        if attempts >= 5:
            conn.execute("DELETE FROM pending_registrations WHERE email = ?", (email,))
            conn.commit()
            raise HTTPException(
                status_code=429,
                detail="Превышено число попыток ввода кода. Зарегистрируйтесь заново.",
            )

        if not hmac.compare_digest(code, real_code):
            conn.execute(
                "UPDATE pending_registrations SET attempts = attempts + 1 WHERE email = ?",
                (email,),
            )
            conn.commit()
            left = 4 - attempts
            raise HTTPException(
                status_code=400,
                detail=f"Неверный код подтверждения. Осталось попыток: {left}",
            )

        role = "admin" if _is_root_admin(username, email) else "user"
        try:
            cur = conn.execute(
                "INSERT INTO users (username, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)",
                (username, email, pwd_hash, role, now_ts),
            )
            user_id = cur.lastrowid
            conn.execute("DELETE FROM pending_registrations WHERE email = ?", (email,))
            conn.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(
                status_code=409, detail="Этот логин или Email уже занят"
            )

    token = _create_token(user_id, username, email, role)
    return {
        "ok": True,
        "token": token,
        "user": {
            "id": user_id,
            "username": username,
            "email": email,
            "role": role,
            "is_root": _is_root_admin(username, email),
        },
    }


@router.post("/login")
def login_user(req: LoginRequest):
    login_val = req.login.strip()
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT id, username, email, password_hash, role FROM users WHERE LOWER(username) = ? OR LOWER(email) = ?",
            (login_val.lower(), login_val.lower()),
        ).fetchone()

        if not row or not _verify_password(req.password, row[3]):
            raise HTTPException(
                status_code=401, detail="Неверный логин/email или пароль"
            )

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
            "is_root": _is_root_admin(username, email),
        },
    }


@router.get("/me")
def get_me(user: Optional[dict[str, Any]] = Depends(get_optional_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Не авторизован")
    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT id, username, email, role FROM users WHERE id = ?", (user["uid"],)
        ).fetchone()
    if not row:
        raise HTTPException(status_code=401, detail="Пользователь не найден")

    return {
        "ok": True,
        "user": {
            "id": row[0],
            "username": row[1],
            "email": row[2],
            "role": row[3],
            "is_root": _is_root_admin(row[1], row[2]),
        },
    }


@router.get("/users")
def list_users(admin: dict[str, Any] = Depends(require_admin)) -> list[dict[str, Any]]:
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
            "created_at": r[4],
        }
        for r in rows
    ]


@router.post("/set_role")
def set_user_role(
    req: SetRoleRequest, root_admin: dict[str, Any] = Depends(require_root_admin)
):
    if req.role not in ("user", "admin"):
        raise HTTPException(
            status_code=400, detail="Недопустимая роль (ожидается user или admin)"
        )

    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT username, email FROM users WHERE id = ?", (req.user_id,)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Пользователь не найден")
        if _is_root_admin(row[0], row[1]) and req.role != "admin":
            raise HTTPException(
                status_code=400, detail="Нельзя снять права с главного администратора"
            )

        conn.execute("UPDATE users SET role = ? WHERE id = ?", (req.role, req.user_id))
        conn.commit()

    return {"ok": True, "user_id": req.user_id, "role": req.role}

class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    new_password: str
    new_password_confirm: str


@router.post("/forgot_password")
def forgot_password(req: ForgotPasswordRequest):
    email = req.email.strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="Некорректный формат Email")

    now_ts = int(time.time())

    with sqlite3.connect(DB_PATH) as conn:
        user_row = conn.execute(
            "SELECT username FROM users WHERE LOWER(email) = ?", (email,)
        ).fetchone()
        if not user_row:
            raise HTTPException(
                status_code=404, detail="Пользователь с таким Email не найден"
            )

        username = user_row[0]
        pend = conn.execute(
            "SELECT last_sent_at FROM password_resets WHERE email = ?", (email,)
        ).fetchone()
        if pend and (now_ts - pend[0]) < 60:
            wait_sec = 60 - (now_ts - pend[0])
            raise HTTPException(
                status_code=429,
                detail=f"Код уже отправлен. Повторная отправка через {wait_sec} сек.",
            )

        code = f"{secrets.randbelow(900000) + 100000}"
        conn.execute(
            """
            INSERT INTO password_resets (email, code, expires_at, last_sent_at, attempts)
            VALUES (?, ?, ?, ?, 0)
            ON CONFLICT(email) DO UPDATE SET
                code = excluded.code,
                expires_at = excluded.expires_at,
                last_sent_at = excluded.last_sent_at,
                attempts = 0
        """,
            (email, code, now_ts + 600, now_ts),
        )
        conn.commit()

    if not _send_verification_email(email, username, code):
        raise HTTPException(
            status_code=500,
            detail="Ошибка отправки письма с кодом. Попробуйте позже.",
        )

    return {"ok": True, "email": email}


@router.post("/reset_password")
def reset_password(req: ResetPasswordRequest):
    email = req.email.strip().lower()
    code = req.code.strip()
    new_pwd = req.new_password

    if len(new_pwd) < 6:
        raise HTTPException(
            status_code=400, detail="Новый пароль должен содержать минимум 6 символов"
        )
    if new_pwd != req.new_password_confirm:
        raise HTTPException(
            status_code=400, detail="Введённые пароли не совпадают"
        )

    now_ts = int(time.time())

    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT code, expires_at, attempts FROM password_resets WHERE email = ?",
            (email,),
        ).fetchone()

        if not row:
            raise HTTPException(
                status_code=400,
                detail="Запрос на сброс пароля не найден. Запросите код заново.",
            )

        real_code, expires_at, attempts = row

        if now_ts > expires_at:
            conn.execute("DELETE FROM password_resets WHERE email = ?", (email,))
            conn.commit()
            raise HTTPException(
                status_code=400,
                detail="Срок действия кода истёк (10 мин). Запросите код повторно.",
            )

        if attempts >= 5:
            conn.execute("DELETE FROM password_resets WHERE email = ?", (email,))
            conn.commit()
            raise HTTPException(
                status_code=429,
                detail="Превышено число попыток. Запросите новый код.",
            )

        if not hmac.compare_digest(code, real_code):
            conn.execute(
                "UPDATE password_resets SET attempts = attempts + 1 WHERE email = ?",
                (email,),
            )
            conn.commit()
            left = 4 - attempts
            raise HTTPException(
                status_code=400,
                detail=f"Неверный код подтверждения. Осталось попыток: {left}",
            )

        user_row = conn.execute(
            "SELECT id, username, role FROM users WHERE LOWER(email) = ?", (email,)
        ).fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="Пользователь не найден")

        user_id, username, role = user_row
        new_hash = _hash_password(new_pwd)

        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?", (new_hash, user_id)
        )
        conn.execute("DELETE FROM password_resets WHERE email = ?", (email,))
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
            "is_root": _is_root_admin(username, email),
        },
    }
