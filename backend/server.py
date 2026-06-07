"""
Sana Bıraktığım Zaman — Digital Time Capsule API
A romantic time-capsule birthday gift app.
"""
from fastapi import FastAPI, APIRouter, HTTPException, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ----- DB -----
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# Admin shared secret (simple gate, this is a single-recipient gift app)
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "dariaforever")

app = FastAPI(title="Sana Bıraktığım Zaman")
api_router = APIRouter(prefix="/api")


# ----- Models -----
class CapsuleBase(BaseModel):
    type: str = "date"  # "date" or "hidden"
    title: str
    body: str = ""
    video_base64: Optional[str] = None  # base64 data url
    mini_game_type: Optional[str] = None  # "none" | "love-meter" | "memory-quiz"
    unlock_date: Optional[str] = None  # ISO date for type=date
    trigger_label: Optional[str] = None  # for type=hidden ("Sadece çok mutluysan aç")
    order: int = 0


class Capsule(CapsuleBase):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class CapsuleCreate(CapsuleBase):
    pass


class CapsuleUpdate(BaseModel):
    type: Optional[str] = None
    title: Optional[str] = None
    body: Optional[str] = None
    video_base64: Optional[str] = None
    mini_game_type: Optional[str] = None
    unlock_date: Optional[str] = None
    trigger_label: Optional[str] = None
    order: Optional[int] = None


class AdminLogin(BaseModel):
    password: str


class CapsulePublic(BaseModel):
    """Returned in the list view. Locked date-capsules hide body/video."""
    id: str
    type: str
    title: str
    unlock_date: Optional[str] = None
    trigger_label: Optional[str] = None
    order: int
    is_unlocked: bool
    has_video: bool
    mini_game_type: Optional[str] = None


# ----- Helpers -----
def _is_unlocked(c: dict) -> bool:
    if c.get("type") == "hidden":
        return True  # the user self-triggers
    iso = c.get("unlock_date")
    if not iso:
        return True
    try:
        d = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except Exception:
        return True
    return datetime.now(timezone.utc) >= d


def _public(c: dict) -> CapsulePublic:
    return CapsulePublic(
        id=c["id"],
        type=c.get("type", "date"),
        title=c["title"],
        unlock_date=c.get("unlock_date"),
        trigger_label=c.get("trigger_label"),
        order=c.get("order", 0),
        is_unlocked=_is_unlocked(c),
        has_video=bool(c.get("video_base64")),
        mini_game_type=c.get("mini_game_type"),
    )


def _full(c: dict) -> Capsule:
    c = {k: v for k, v in c.items() if k != "_id"}
    return Capsule(**c)


def require_admin(authorization: Optional[str]):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Yetkisiz")
    token = authorization[len("Bearer "):]
    if token != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Şifre hatalı")


# ----- Routes -----
@api_router.get("/")
async def root():
    return {"message": "Sana Bıraktığım Zaman"}


@api_router.get("/capsules", response_model=List[CapsulePublic])
async def list_capsules():
    docs = await db.capsules.find({}, {"_id": 0}).sort("order", 1).to_list(1000)
    return [_public(d) for d in docs]


@api_router.get("/capsules/{capsule_id}")
async def get_capsule(capsule_id: str):
    doc = await db.capsules.find_one({"id": capsule_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Kapsül bulunamadı")
    if not _is_unlocked(doc):
        raise HTTPException(status_code=423, detail="Zamanı gelmedi")
    return _full(doc).model_dump()


# ----- Admin -----
@api_router.post("/admin/login")
async def admin_login(payload: AdminLogin):
    if payload.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Şifre hatalı")
    return {"token": ADMIN_PASSWORD}


@api_router.get("/admin/capsules", response_model=List[Capsule])
async def admin_list(authorization: Optional[str] = Header(None)):
    require_admin(authorization)
    docs = await db.capsules.find({}, {"_id": 0}).sort("order", 1).to_list(1000)
    return [_full(d) for d in docs]


@api_router.post("/admin/capsules", response_model=Capsule)
async def admin_create(payload: CapsuleCreate, authorization: Optional[str] = Header(None)):
    require_admin(authorization)
    c = Capsule(**payload.model_dump())
    await db.capsules.insert_one(c.model_dump())
    return c


@api_router.put("/admin/capsules/{capsule_id}", response_model=Capsule)
async def admin_update(
    capsule_id: str,
    payload: CapsuleUpdate,
    authorization: Optional[str] = Header(None),
):
    require_admin(authorization)
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        doc = await db.capsules.find_one({"id": capsule_id}, {"_id": 0})
        if not doc:
            raise HTTPException(404, "Kapsül bulunamadı")
        return _full(doc)
    res = await db.capsules.update_one({"id": capsule_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(404, "Kapsül bulunamadı")
    doc = await db.capsules.find_one({"id": capsule_id}, {"_id": 0})
    return _full(doc)


@api_router.delete("/admin/capsules/{capsule_id}")
async def admin_delete(capsule_id: str, authorization: Optional[str] = Header(None)):
    require_admin(authorization)
    res = await db.capsules.delete_one({"id": capsule_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Kapsül bulunamadı")
    return {"ok": True}


@api_router.post("/admin/seed")
async def admin_seed(authorization: Optional[str] = Header(None)):
    """Re-seed default capsules (idempotent: only inserts if collection empty)."""
    require_admin(authorization)
    existing = await db.capsules.count_documents({})
    if existing > 0:
        return {"ok": True, "seeded": False, "count": existing}
    await _seed_defaults()
    count = await db.capsules.count_documents({})
    return {"ok": True, "seeded": True, "count": count}


# ----- Seed -----
async def _seed_defaults():
    """Initial capsules — boyfriend can edit through admin."""
    defaults = [
        # Date capsules
        {
            "type": "date",
            "title": "Doğum Günün Kutlu Olsun",
            "body": (
                "Merhaba güzelim, doğum günün kutlu olsun.\n\n"
                "Bu uygulamayı tam bu gün için hazırladım. Her ay sana bir kapsül açılacak. "
                "Bazıları mektup, bazıları video, bazıları küçük sürprizler.\n\n"
                "Bugün ilk kapsül açıldı. Hoş geldin Darya."
            ),
            "unlock_date": "2026-07-24T00:00:00+00:00",
            "mini_game_type": "love-meter",
            "order": 1,
        },
        {
            "type": "date",
            "title": "Ağustos: Yaz Sıcağı",
            "body": "Ağustos geldi. Umarım deniz görmüşsündür. Bu ay seninle birlikte olmasak bile, bu satırlarda hep ordayım.",
            "unlock_date": "2026-08-01T00:00:00+00:00",
            "order": 2,
        },
        {
            "type": "date",
            "title": "Eylül: Yeni Bir Sayfa",
            "body": "Eylül her zaman yeni başlangıçlar ayı oldu. Bu ay kendine küçük bir hediye al, benden olsun.",
            "unlock_date": "2026-09-01T00:00:00+00:00",
            "mini_game_type": "memory-quiz",
            "order": 3,
        },
        {
            "type": "date",
            "title": "Ekim: Sonbahar Mektubu",
            "body": "Yapraklar düşerken, sen hâlâ benim için en güzel mevsimsin.",
            "unlock_date": "2026-10-01T00:00:00+00:00",
            "order": 4,
        },
        {
            "type": "date",
            "title": "Kasım: Üşüdüğün Zaman",
            "body": "Kasımda üşürsün biliyorum. Bu satırları okurken sıcak bir çay yap kendine, ben yanındayım.",
            "unlock_date": "2026-11-01T00:00:00+00:00",
            "order": 5,
        },
        {
            "type": "date",
            "title": "Ocak: Yeni Yıl",
            "body": "Yeni bir yıl. Senin için tüm dileklerim gerçek olsun. Ve unutma, ben her zaman senin için buradayım.",
            "unlock_date": "2027-01-01T00:00:00+00:00",
            "order": 6,
        },
        {
            "type": "date",
            "title": "Eğer hâlâ buradaysan...",
            "body": (
                "Bu siteyi hazırladığım gün seni ne kadar sevdiğimi anlatmaya çalışmıştım.\n\n"
                "Ama bir yıl geçti.\n\n"
                "Ve bugün seni daha çok seviyorum.\n\n"
                "Eğer hâlâ buradaysan, eğer hâlâ açıyorsan bu kapsülü, "
                "bil ki bir yıl önceki ben şu an mutlu. Çünkü sen hâlâ varsın."
            ),
            "unlock_date": "2027-07-24T00:00:00+00:00",
            "order": 7,
        },
        # Hidden / mood-triggered capsules
        {
            "type": "hidden",
            "title": "Mutluluğun Hak Ettiğin Şey",
            "body": (
                "Mutlu olduğunu hayal edebiliyorum şu an. "
                "Gözlerin gülüyordur, omuzların hafifletmiştir. "
                "Hiçbir şey değiştirme, sadece o anı yaşa. Seni öyle çok seviyorum ki."
            ),
            "trigger_label": "Sadece çok mutluysan aç",
            "order": 100,
        },
        {
            "type": "hidden",
            "title": "Ağlamak Zayıflık Değil",
            "body": (
                "Bugün ağladıysan, hiç sorun değil. Ağlamak içindeki bir şeyleri temizlemek demek. "
                "Bir tane derin nefes al. Sonra bir tane daha. "
                "Sen benim için her zaman en güçlüsün, ağladığın günde bile."
            ),
            "trigger_label": "Bugün ağladıysan aç",
            "order": 101,
        },
        {
            "type": "hidden",
            "title": "Ben Buradayım",
            "body": (
                "Beni özlediysen — ki muhtemelen şu an öyledir — gözünü kapat. "
                "Şimdi avucunun içine bak. Hatırlıyor musun, parmaklarımız nasıl da geçerdi birbirine? "
                "İşte ben oradayım. Hep oradayım."
            ),
            "trigger_label": "Beni özlediysen aç",
            "order": 102,
        },
    ]
    docs = [Capsule(**d).model_dump() for d in defaults]
    if docs:
        await db.capsules.insert_many(docs)


@app.on_event("startup")
async def on_startup():
    count = await db.capsules.count_documents({})
    if count == 0:
        await _seed_defaults()
        logger.info("Seeded default capsules")


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
