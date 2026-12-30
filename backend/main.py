import json
import os
import hashlib
from pathlib import Path
from typing import Any, Dict, List, Optional
from fastapi import FastAPI, HTTPException, UploadFile, File, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from datetime import date
from fastapi import FastAPI, HTTPException, UploadFile, File, Request, Depends
try:
    from backend.auth import router as auth_router, get_optional_user, require_admin
except ImportError:
    from auth import router as auth_router, get_optional_user, require_admin

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
PROFILES_DIR = BASE_DIR / "data" / "profiles"
PROFILES_DIR.mkdir(parents=True, exist_ok=True)
STATS_FILE = BASE_DIR / "data" / "visitors.json"

app = FastAPI(title="ECU Emulator Ecosystem API", version="1.0.0")
app.include_router(auth_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

def load_visitor_stats() -> Dict[str, Any]:
    if STATS_FILE.exists():
        try:
            return json.loads(STATS_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"total_views": 1240, "unique_visitors": 318, "today_date": str(date.today()), "today_hashes": []}

def save_visitor_stats(stats: Dict[str, Any]) -> None:
    STATS_FILE.write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")

@app.delete("/api/profiles/{profile_id}")
def delete_profile(profile_id: str, user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    if not user:
        raise HTTPException(status_code=401, detail="Требуется авторизация")

    safe_id = "".join(c for c in profile_id if c.isalnum() or c in ("_", "-"))
    fpath = PROFILES_DIR / f"{safe_id}.json"
    if not fpath.exists():
        raise HTTPException(status_code=404, detail="Профиль не найден")

    data = json.loads(fpath.read_text(encoding="utf-8"))
    author = data.get("meta", {}).get("author", "")

    # Удалять может либо администратор (любой профиль), либо сам автор (свой профиль)
    if user.get("role") != "admin" and author != user.get("sub"):
        raise HTTPException(status_code=403, detail="Недостаточно прав для удаления этого профиля")

    fpath.unlink()
    return {"ok": True}

@app.post("/api/stats/hit")
def register_visit(request: Request):
    stats = load_visitor_stats()
    today_str = str(date.today())

    if stats.get("today_date") != today_str:
        stats["today_date"] = today_str
        stats["today_hashes"] = []

    client_ip = request.client.host if request.client else "unknown"
    ua = request.headers.get("user-agent", "")
    visitor_hash = hashlib.sha256(f"{client_ip}:{ua}".encode("utf-8")).hexdigest()[:16]

    stats["total_views"] = int(stats.get("total_views", 0)) + 1
    if visitor_hash not in stats["today_hashes"]:
        stats["today_hashes"].append(visitor_hash)
        stats["unique_visitors"] = int(stats.get("unique_visitors", 0)) + 1

    save_visitor_stats(stats)
    return {
        "total_views": stats["total_views"],
        "unique_visitors": stats["unique_visitors"],
        "online_today": len(stats["today_hashes"])
    }

# Стартовые встроенные профили (если папка data/profiles пуста)
DEFAULT_PROFILES = [
    {
        "id": "ford_focus_20",
        "format": "ECU_EMULATOR_PROFILE_V2",
        "meta": {"makeCode": 2, "make": "Ford", "model": "Focus", "author": "Official", "desc": "2.0 Duratec HE • Исправный ХХ"},
        "vin": "WF0PXXGCHPF012345",
        "ecuName": "ECM-Focus20",
        "service01": {
            "0x04": {"value": 23.5, "mode": "STATIC"},
            "0x05": {"value": 90.0, "mode": "STATIC"},
            "0x06": {"value": 0.8, "mode": "WAVE", "min": -2.0, "max": 2.5, "periodMs": 4000},
            "0x07": {"value": 1.2, "mode": "STATIC"},
            "0x0A": {"value": 360.0, "mode": "STATIC"},
            "0x0B": {"value": 33.0, "mode": "STATIC"},
            "0x0C": {"value": 820.0, "mode": "WAVE", "min": 790.0, "max": 850.0, "periodMs": 3000},
            "0x0D": {"value": 0.0, "mode": "STATIC"},
            "0x0E": {"value": 8.5, "mode": "STATIC"},
            "0x0F": {"value": 28.0, "mode": "STATIC"},
            "0x10": {"value": 2.65, "mode": "STATIC"},
            "0x11": {"value": 12.2, "mode": "STATIC"}
        },
        "dtc": {"stored": [], "pending": [], "permanent": []}
    },
    {
        "id": "renault_kaptur_16",
        "format": "ECU_EMULATOR_PROFILE_V2",
        "meta": {"makeCode": 6, "make": "Renault", "model": "Kaptur", "author": "Official", "desc": "1.6 H4M • Подсос воздуха (STFT +24%)"},
        "vin": "X7LASRBA658123456",
        "ecuName": "EMS3125",
        "service01": {
            "0x04": {"value": 29.0, "mode": "STATIC"},
            "0x05": {"value": 92.0, "mode": "STATIC"},
            "0x06": {"value": 24.5, "mode": "WAVE", "min": 21.0, "max": 27.0, "periodMs": 2500},
            "0x07": {"value": 14.0, "mode": "STATIC"},
            "0x0A": {"value": 350.0, "mode": "STATIC"},
            "0x0B": {"value": 46.0, "mode": "STATIC"},
            "0x0C": {"value": 940.0, "mode": "SWEEP", "min": 880.0, "max": 1020.0, "periodMs": 2000},
            "0x0D": {"value": 0.0, "mode": "STATIC"},
            "0x0E": {"value": 11.0, "mode": "STATIC"},
            "0x0F": {"value": 34.0, "mode": "STATIC"},
            "0x10": {"value": 1.85, "mode": "STATIC"},
            "0x11": {"value": 14.1, "mode": "STATIC"}
        },
        "dtc": {"stored": ["P0171"], "pending": ["P0300"], "permanent": []}
    },
    {
        "id": "chery_tiggo4_15t",
        "format": "ECU_EMULATOR_PROFILE_V2",
        "meta": {"makeCode": 9, "make": "Chery", "model": "Tiggo4", "author": "Official", "desc": "1.5 Turbo • Разгон в движении"},
        "vin": "LVVDB11B5KD098765",
        "ecuName": "BOSCH-ME17",
        "service01": {
            "0x04": {"value": 58.0, "mode": "SWEEP", "min": 35.0, "max": 78.0, "periodMs": 5000},
            "0x05": {"value": 94.0, "mode": "STATIC"},
            "0x06": {"value": -1.5, "mode": "STATIC"},
            "0x07": {"value": 0.5, "mode": "STATIC"},
            "0x0A": {"value": 410.0, "mode": "STATIC"},
            "0x0B": {"value": 125.0, "mode": "SWEEP", "min": 85.0, "max": 165.0, "periodMs": 5000},
            "0x0C": {"value": 2450.0, "mode": "SWEEP", "min": 1600.0, "max": 3400.0, "periodMs": 5000},
            "0x0D": {"value": 68.0, "mode": "SWEEP", "min": 40.0, "max": 95.0, "periodMs": 5000},
            "0x0E": {"value": 19.5, "mode": "STATIC"},
            "0x0F": {"value": 38.0, "mode": "STATIC"},
            "0x10": {"value": 18.4, "mode": "SWEEP", "min": 11.0, "max": 28.0, "periodMs": 5000},
            "0x11": {"value": 34.0, "mode": "SWEEP", "min": 22.0, "max": 48.0, "periodMs": 5000}
        },
        "dtc": {"stored": [], "pending": [], "permanent": []}
    },
    {
        "id": "haval_dargo_20t",
        "format": "ECU_EMULATOR_PROFILE_V2",
        "meta": {"makeCode": 11, "make": "Haval", "model": "Dargo", "author": "Official", "desc": "2.0T GW4N20 • Нормальная работа"},
        "vin": "LGWFF6A58NH654321",
        "ecuName": "ECM-GW4N20",
        "service01": {
            "0x04": {"value": 21.0, "mode": "STATIC"},
            "0x05": {"value": 89.0, "mode": "STATIC"},
            "0x06": {"value": 0.0, "mode": "STATIC"},
            "0x07": {"value": -0.8, "mode": "STATIC"},
            "0x0A": {"value": 380.0, "mode": "STATIC"},
            "0x0B": {"value": 31.0, "mode": "STATIC"},
            "0x0C": {"value": 780.0, "mode": "STATIC"},
            "0x0D": {"value": 0.0, "mode": "STATIC"},
            "0x0E": {"value": 7.5, "mode": "STATIC"},
            "0x0F": {"value": 26.0, "mode": "STATIC"},
            "0x10": {"value": 2.95, "mode": "STATIC"},
            "0x11": {"value": 11.8, "mode": "STATIC"}
        },
        "dtc": {"stored": [], "pending": [], "permanent": []}
    },
    {
        "id": "renault_logan_16",
        "format": "ECU_EMULATOR_PROFILE_V2",
        "meta": {"makeCode": 6, "make": "Renault", "model": "Logan", "author": "Official", "desc": "1.6 K7M • Пропуски 1-го цилиндра"},
        "vin": "X7LLSRB2H54321987",
        "ecuName": "EMS3132",
        "service01": {
            "0x04": {"value": 31.0, "mode": "STATIC"},
            "0x05": {"value": 93.0, "mode": "STATIC"},
            "0x06": {"value": 11.5, "mode": "STATIC"},
            "0x07": {"value": 4.2, "mode": "STATIC"},
            "0x0A": {"value": 345.0, "mode": "STATIC"},
            "0x0B": {"value": 41.0, "mode": "STATIC"},
            "0x0C": {"value": 740.0, "mode": "WAVE", "min": 660.0, "max": 810.0, "periodMs": 1200},
            "0x0D": {"value": 0.0, "mode": "STATIC"},
            "0x0E": {"value": 6.0, "mode": "STATIC"},
            "0x0F": {"value": 31.0, "mode": "STATIC"},
            "0x10": {"value": 2.40, "mode": "STATIC"},
            "0x11": {"value": 13.5, "mode": "STATIC"}
        },
        "dtc": {"stored": ["P0301"], "pending": ["P0301"], "permanent": []}
    }
]

def seed_profiles():
    for p in DEFAULT_PROFILES:
        fpath = PROFILES_DIR / f"{p['id']}.json"
        if not fpath.exists():
            fpath.write_text(json.dumps(p, ensure_ascii=False, indent=2), encoding="utf-8")

seed_profiles()

@app.get("/api/profiles")
def list_profiles() -> List[Dict[str, Any]]:
    items = []
    for fpath in sorted(PROFILES_DIR.glob("*.json")):
        try:
            data = json.loads(fpath.read_text(encoding="utf-8"))
            meta = data.get("meta", {})
            items.append({
                "id": fpath.stem,
                "make": meta.get("make", "Generic"),
                "model": meta.get("model", fpath.stem),
                "makeCode": meta.get("makeCode", 255),
                "desc": meta.get("desc", ""),
                "author": meta.get("author", "Community"),
                "dtcs": data.get("dtc", {}).get("stored", [])
            })
        except Exception:
            continue
    return items

@app.get("/api/profiles/{profile_id}")
def get_profile(profile_id: str) -> Dict[str, Any]:
    safe_id = "".join(c for c in profile_id if c.isalnum() or c in ("_", "-"))
    fpath = PROFILES_DIR / f"{safe_id}.json"
    if not fpath.exists():
        raise HTTPException(status_code=404, detail="Профиль не найден")
    return json.loads(fpath.read_text(encoding="utf-8"))

@app.post("/api/profiles/upload")
async def upload_profile(file: UploadFile = File(...), user: dict = Depends(get_optional_user)):
    raw = await file.read()
    try:
        data = json.loads(raw.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Некорректный JSON-файл")

    if data.get("format") != "ECU_EMULATOR_PROFILE_V2" or "service01" not in data:
        raise HTTPException(status_code=400, detail="Поддерживается только формат ECU_EMULATOR_PROFILE_V2")
    meta = data.setdefault("meta", {})
    if user and user.get("sub"):
        meta["author"] = user["sub"]
    meta = data.get("meta", {})
    make = str(meta.get("make", "custom")).lower().replace(" ", "_")
    model = str(meta.get("model", "profile")).lower().replace(" ", "_")
    safe_name = "".join(c for c in f"{make}_{model}" if c.isalnum() or c in ("_", "-"))[:40] or "custom_profile"

    target = PROFILES_DIR / f"{safe_name}.json"
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "id": safe_name}

# Раздача статических файлов фронтенда
app.mount("/css", StaticFiles(directory=FRONTEND_DIR / "css"), name="css")
app.mount("/js", StaticFiles(directory=FRONTEND_DIR / "js"), name="js")
app.mount("/assets", StaticFiles(directory=FRONTEND_DIR / "assets"), name="assets")
app.mount("/views", StaticFiles(directory=FRONTEND_DIR / "views"), name="views")

@app.get("/")
def serve_index():
    return FileResponse(FRONTEND_DIR / "index.html")