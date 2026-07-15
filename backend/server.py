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
    force_unlocked: bool = False  # admin override — unlock regardless of date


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
    force_unlocked: Optional[bool] = None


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
    if c.get("force_unlocked"):
        return True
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
        raise HTTPException(status_code=401, detail="Unauthorized")
    token = authorization[len("Bearer "):]
    if token != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Wrong password")


# ----- Routes -----
@api_router.get("/")
async def root():
    return {"message": "Time I Left For You"}


@api_router.get("/capsules", response_model=List[CapsulePublic])
async def list_capsules():
    docs = await db.capsules.find({}, {"_id": 0}).sort("order", 1).to_list(1000)
    return [_public(d) for d in docs]


@api_router.get("/capsules/{capsule_id}")
async def get_capsule(capsule_id: str):
    doc = await db.capsules.find_one({"id": capsule_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Capsule not found")
    if not _is_unlocked(doc):
        raise HTTPException(status_code=423, detail="It's not time yet")
    return _full(doc).model_dump()


# ----- Admin -----
@api_router.post("/admin/login")
async def admin_login(payload: AdminLogin):
    if payload.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Wrong password")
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
    # `force_unlocked` can be explicitly False; treat False as a valid update
    raw = payload.model_dump(exclude_unset=True)
    if "force_unlocked" in raw:
        updates["force_unlocked"] = raw["force_unlocked"]
    if not updates:
        doc = await db.capsules.find_one({"id": capsule_id}, {"_id": 0})
        if not doc:
            raise HTTPException(404, "Capsule not found")
        return _full(doc)
    res = await db.capsules.update_one({"id": capsule_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(404, "Capsule not found")
    doc = await db.capsules.find_one({"id": capsule_id}, {"_id": 0})
    return _full(doc)


@api_router.delete("/admin/capsules/{capsule_id}")
async def admin_delete(capsule_id: str, authorization: Optional[str] = Header(None)):
    require_admin(authorization)
    res = await db.capsules.delete_one({"id": capsule_id})
    if res.deleted_count == 0:
        raise HTTPException(404, "Capsule not found")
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
        # Date capsules — only notes, no games/videos
        {
            "type": "date",
            "title": "🎂 Doğum Günün Kutlu Olsun Bebeğim",
            "body": (
                "Merhaba doğum günü kızı 🎉\n\n"
                "Bugün 24 Temmuz. Yani senin günün. Yani dünyanın en güzel gününün başladığı gün.\n\n"
                "Küçük bir itiraf: Bu uygulamayı yaparken 47 kere hata verdi, 3 kere bilgisayarı kapatıp \n"
                "gitmek istedim, 1 kere de tuşlara vurdum. Ama sonunda başardım — çünkü sen buna değersin.\n\n"
                "Şimdi ciddi olalım biraz:\n"
                "Seninle tanıştığım andan beri hayatım bir öncesi bir de sonrası diye ikiye bölündü. "
                "Öncesi kısımda bir çocuk vardı ki hayatı tarif edemezdi. Sonrasında ise senin gülüşünü "
                "gördüğünde 'işte' diyen biri var.\n\n"
                "Bugün bir dilek tut ve mumları üfle. Sonra da benim adıma bir dilek daha tut — \n"
                "benim tek dileğim zaten senin dileklerin gerçek olsun.\n\n"
                "Doğum günün kutlu olsun aşkım. Seni hayatımdaki en büyük şans olarak sayıyorum. "
                "(İkinciyse, üniversiteyi geçmemdi ama ondan çok daha önemlisin sen 😄)\n\n"
                "Seni seviyorum. Çok. Fazla. Hâlâ."
            ),
            "unlock_date": "2026-07-24T00:00:00+00:00",
            "order": 1,
        },
        {
            "type": "date",
            "title": "Ağustos: Yaz sana yakıştı",
            "body": (
                "1 Ağustos. Yaz orta yerinde.\n\n"
                "Umarım şu an denize yakın bir yerdesin. Umarım cildinde tuz kokusu, saçında rüzgâr var. "
                "Umarım güneşten yorulmuş, gölgeye kaçmışsın ve o gölgede bir dondurma yiyorsun.\n\n"
                "Bilirsin, ben yazı çok severim. Ama seninle geçirdiğim ilk yazdan sonra 'yaz' kelimesi "
                "artık benim için bir mevsim değil — senin adının başka bir söylenişi.\n\n"
                "Bu ay kendine iyi bak. Bol su iç. Kremini sürmeyi unutma. Ve arada bir gökyüzüne bak — "
                "orada bir yerlerde ben de aynı gökyüzüne bakıyor olacağım.\n\n"
                "Uzaklardan da olsa, hep yanındayım."
            ),
            "unlock_date": "2026-08-01T00:00:00+00:00",
            "order": 2,
        },
        {
            "type": "date",
            "title": "Eylül: Yeni bir sayfa",
            "body": (
                "1 Eylül. Yaz bitiyor, sonbahar başlıyor.\n\n"
                "Eylül hep yeni başlangıçların ayı olmuştur benim için. Okulun ilk günü, defterlerin "
                "boş sayfaları, kalem kutularının o özel kokusu.\n\n"
                "Bu ay senin için de yeni bir sayfa açılsın istiyorum. Neyi bırakmak istiyorsan bırak. "
                "Hangi cesarete ihtiyacın varsa al. Ne dilersen dile.\n\n"
                "Ve unutma: Ne yaparsan yap, ne kadar zor gelirse gelsin, senin arkanda hep bir ben olacak. "
                "Sessizce, gürültüsüzce, ama her zaman.\n\n"
                "Bugün kendine küçük bir hediye al. Küçücük. Bir kalem, bir çiçek, bir kahve. "
                "Benim için al onu. Söz veriyorum: Sen aldığında, sanki ben almışım gibi mutlu olacağım."
            ),
            "unlock_date": "2026-09-01T00:00:00+00:00",
            "order": 3,
        },
        {
            "type": "date",
            "title": "Ekim: Sonbaharın en güzel yanı",
            "body": (
                "1 Ekim. Yapraklar sararmaya başladı.\n\n"
                "Sonbaharı seviyorum çünkü sonbahar da senin gibi — hem hüzünlü hem güzel, hem sakin "
                "hem canlı. Yapraklar dökülürken bile bir şeylere umut olur.\n\n"
                "Bu ay sana bir şey söylemek istiyorum: Sen benim için sadece 'sevdiğim insan' değilsin. "
                "Sen benim en iyi arkadaşım, en sağlam limanım, en dürüst aynamsın. Ne zaman kendimi \n"
                "kaybetsem, sende kendimi buluyorum.\n\n"
                "Bir sıcak çay yap kendine. Camdan dışarıya bak. Yaprakların dansını izle. "
                "Ve şunu bil: Şu an bir yerlerde, ben de aynı yaprakların düşüşünü izliyorum, seni düşünerek.\n\n"
                "Sonbaharın en güzel yanı — bir sonraki bahara olan umut."
            ),
            "unlock_date": "2026-10-01T00:00:00+00:00",
            "order": 4,
        },
        {
            "type": "date",
            "title": "Kasım: Üşüdüğünde okuman için",
            "body": (
                "1 Kasım. Hava soğudu, biliyorum.\n\n"
                "Sen kasımda üşürsün. Ellerinin buz gibi olduğunu, ayaklarının burun uçlarının kızardığını "
                "biliyorum. Bu yüzden bu mektubu şimdi yazıyorum — üşüdüğünde okuyasın diye.\n\n"
                "Şu an gözünü bir saniye kapa. Derin bir nefes al. \n"
                "Şimdi hayal et: Benim ellerim senin ellerinde. Senin ellerin ısındı. Kalbin de.\n\n"
                "Bu mektup soğuk günlerde sıcak bir battaniye olsun sana. \n"
                "Ne zaman üşürsen aç ve oku. Her okuduğunda içinde küçücük bir sıcaklık hisset.\n\n"
                "Çünkü ben oradayım. Hep oradayım. Ve seni ısıtmak için buradayım."
            ),
            "unlock_date": "2026-11-01T00:00:00+00:00",
            "order": 5,
        },
        {
            "type": "date",
            "title": "Aralık: Yılın son ayı, en güzeli",
            "body": (
                "1 Aralık. Yıl bitiyor, yeni bir yıl yaklaşıyor.\n\n"
                "Bu yıl neler yaşadın? Neler öğrendin? Nelere gülmüşsün, nelere ağlamışsın?\n\n"
                "Ben senin adına bir liste yaptım:\n"
                "— Sen bu yıl daha güçlü oldun (kendini hâlâ görmesen de).\n"
                "— Sen bu yıl daha güzel oldun (bu mümkün değil sanmıştım ama oldu).\n"
                "— Sen bu yıl daha çok sevildin (benim tarafımdan, hem de nasıl).\n\n"
                "Aralık sıcak evler, sıcak yemekler, sıcak battaniyeler ayı. Kar yağarsa camdan izle. "
                "Yıldızlar parlarsa dilek tut. Ve yeni yıla girerken, bir şey bil:\n\n"
                "Sonraki yıl da, ondan sonraki de, hep senin yanında olacak birileri var. "
                "Ben, aramızdaki mesafe ne olursa olsun, hep onlardan biriyim.\n\n"
                "Yılın son ayı en güzeli oldu — çünkü sen hâlâ buradasın. 🕯️"
            ),
            "unlock_date": "2026-12-01T00:00:00+00:00",
            "order": 6,
        },
        # Hidden / mood-triggered capsules — Turkish
        {
            "type": "hidden",
            "title": "Mutluluk sana yakışıyor",
            "body": (
                "Mutlu olduğunu hayal edebiliyorum şu an. "
                "Gözlerin gülüyordur, omuzların hafiflemişt̆ir. "
                "Hiçbir şey değiştirme, sadece o anı yaşa. Seni öyle çok seviyorum ki."
            ),
            "trigger_label": "Sadece çok mutluysan aç",
            "order": 100,
        },
        {
            "type": "hidden",
            "title": "Ağlamak zayıflık değil",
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
            "title": "Ben buradayım",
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
