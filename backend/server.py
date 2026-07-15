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
        # Date capsules — flirt tone, not committed relationship
        {
            "type": "date",
            "title": "🎂 Doğum günün kutlu olsun Darya",
            "body": (
                "Merhaba Darya.\n\n"
                "Bugün 24 Temmuz. Yani senin günün.\n\n"
                "Küçük bir itiraf: Bu uygulamayı yaparken 47 kere hata verdi, 3 kere bilgisayarı "
                "kapatıp gitmek istedim, 1 kere de tuşlara vurdum. Ama sonunda başardım — "
                "çünkü sen buna değersin.\n\n"
                "Sana bir hediye almak istedim ama şey, sana ne alsam sen zaten daha iyisine layıksın. "
                "O yüzden içine baktığın zaman biraz beni bulacağın bir şey yapayım dedim. "
                "Sonuçta ne aldıysam kaybolur ama bu — bu senin cebinde, ne zaman istersen açabileceğin bir yer.\n\n"
                "Her ay bir kapsül açılacak sana. Bazı günler bir not, bazı günler bir soru, "
                "belki bazen sadece 'iyi ki varsın' demek için bir cümle.\n\n"
                "Bugün ne yapıyor olursan ol, umarım gülüyorsundur. Umarım sevdiğin bir yerlerde, "
                "sevdiğin bir şey yiyorsun. Umarım biri sana bugün ne kadar özel olduğunu söylemiştir.\n\n"
                "Söylememişse: Sen bu dünyanın en özel günlerinden birisin, Darya. Doğum günün kutlu olsun.\n\n"
                "Not: Mumları üflerken bir dilek tutarsan, sadece meraktan — umarım orada ben de küçük bir yer kapmışımdır. 😊"
            ),
            "unlock_date": "2026-07-24T00:00:00+00:00",
            "order": 1,
        },
        {
            "type": "date",
            "title": "Ağustos: Yaz sana yakışıyor",
            "body": (
                "1 Ağustos. Yaz orta yerinde.\n\n"
                "Umarım şu an denize yakın bir yerdesin. Umarım cildinde tuz kokusu, "
                "saçında rüzgâr var. Umarım güneşten yorulmuşsun ve o gölgede bir dondurma yiyorsun.\n\n"
                "Bilirsin, ben yazı çok severim. Ama seni tanıdıktan sonra fark ettim — "
                "meğer yaz aslında bir mevsim değilmiş, senin gibi biriyle karşılaşınca ortaya çıkan bir his miymiş neymiş.\n\n"
                "Bu ay kendine iyi bak. Bol su iç. Kremini sürmeyi unutma. \n"
                "Ve ne zaman bir yerlere gitsen — bana da bir fotoğraf gönder istersen. \n"
                "Merak ediyorum senin gözünden dünya nasıl gözüküyor.\n\n"
                "Ağustos senin olsun."
            ),
            "unlock_date": "2026-08-01T00:00:00+00:00",
            "order": 2,
        },
        {
            "type": "date",
            "title": "Eylül: Yeni bir sayfa",
            "body": (
                "1 Eylül. Yaz bitiyor, sonbahar başlıyor.\n\n"
                "Eylül hep yeni başlangıçların ayı olmuştur. Okulun ilk günü, defterlerin boş sayfaları, "
                "kalem kutularının o özel kokusu. İnsanın 'yeni bir şeyler olacak' hissettiği ay.\n\n"
                "Ben bu ay sana bir soru sormak istiyorum:\n"
                "Bu yıl kendin için ne dilerdin?\n\n"
                "Gerçek bir cevap istersen bir yere yaz. Küçük bir kâğıda, notlarına, aklına — fark etmez. "
                "Bu ayın sonunda tekrar bak. Bakalım kendi kendine ne söz vermişsin.\n\n"
                "Bu ay senin için küçük bir hediye al. Küçücük. Bir kalem, bir çiçek, bir kahve. "
                "Aldığında bir saniyeliğine 'benim için de al' diye düşün — o bir saniye yeter.\n\n"
                "Eylülün hayırlı olsun, Darya."
            ),
            "unlock_date": "2026-09-01T00:00:00+00:00",
            "order": 3,
        },
        {
            "type": "date",
            "title": "Ekim: Sonbahar mektubu",
            "body": (
                "1 Ekim. Yapraklar sararmaya başladı.\n\n"
                "Sonbaharı seven biri misin bilmiyorum. Ama biliyor musun, sonbahar bir şeye çok benziyor — "
                "sana. Hem hüzünlü hem güzel. Hem sakin hem canlı. Hem güvenli hem gizemli.\n\n"
                "Bu ay senin için bir şey yaptım (kafamın içinde):\n"
                "Kafamda küçük bir 'Darya' listesi var. Ne mi yazıyor?\n"
                "— Rahat ettirdiği sessizlikler\n"
                "— Nasıl gülüyor olduğu\n"
                "— Bir konudan bahsederken gözlerinin nasıl parladığı\n"
                "— O ilk merhaba dediğin an\n\n"
                "Liste uzuyor. Ama tam okumaya kalksam bir gün gitmez. Bir başka mektupta devam ederiz.\n\n"
                "Kendine bir sıcak çay yap. Camdan dışarıya bak. Yaprakların dansını izle. "
                "Ve bir saniyeliğine — sadece bir saniyeliğine — bunu senin için biri yazmış olsa nasıl olurdu diye düşün."
            ),
            "unlock_date": "2026-10-01T00:00:00+00:00",
            "order": 4,
        },
        {
            "type": "date",
            "title": "Kasım: Üşüdüğünde okuman için",
            "body": (
                "1 Kasım. Hava soğudu, biliyorum.\n\n"
                "Sen kasımda üşürsün diye tahmin ediyorum. Ellerin buz gibi, ayak burunların kızarmış olabilir. "
                "Bu yüzden bu mektubu şimdi yazıyorum — üşüdüğünde okuyasın diye.\n\n"
                "Bu mektup soğuk günlerde küçük bir cep sobası olsun sana. \n"
                "Ne zaman üşürsen aç, oku. Her okuduğunda içinde biraz sıcaklık hissetmeni umuyorum.\n\n"
                "Ve şunu da bilmen için: Ne zaman aklıma gelsen (yani sık sık), "
                "seni ısıtacak bir kelimeyi düşünmediğim gün yok gibi.\n\n"
                "Kasımın hafif geçsin, Darya."
            ),
            "unlock_date": "2026-11-01T00:00:00+00:00",
            "order": 5,
        },
        {
            "type": "date",
            "title": "Aralık: Yılın son ayı",
            "body": (
                "1 Aralık. Yıl bitiyor.\n\n"
                "Bu yıl nasıl geçti senin için? Neler öğrendin, nelere gülmüşsün, nelere ağlamışsın?\n\n"
                "Ben bu yıl bir şey öğrendim: Biriyle tanışmak insanı değiştirir. Sen değiştirdin.\n"
                "Hayır, dram yok, sadece basit bir şey — daha çok gülüyorum. \n"
                "Bunun ne kadar senden geldiğini söylemek istedim.\n\n"
                "Aralık sıcak evler, sıcak yemekler, sıcak battaniyeler ayı. Kar yağarsa camdan izle. "
                "Yıldızlar parlarsa bir dilek tut — ne dilediğini merak edeceğim ama kalsın, sen bil.\n\n"
                "Ve yeni yıla girmeden önce bilmen için: Sonraki yılın ne getireceğini bilmiyorum. "
                "Ama umarım içinde biraz da benimle ilgili bölümler vardır. 🕯️\n\n"
                "İyi ki bu yıl seninle karşılaşmışım."
            ),
            "unlock_date": "2026-12-01T00:00:00+00:00",
            "order": 6,
        },
        # Hidden / mood-triggered capsules — flirt tone
        {
            "type": "hidden",
            "title": "Mutluluk sana yakışıyor",
            "body": (
                "Mutlu olduğunu hayal edebiliyorum şu an.\n\n"
                "Gözlerin gülüyordur. Omuzların hafiflemiştir. "
                "Belki de biraz garip görünüyorsundur — çünkü içten içe çok mutlusundur.\n\n"
                "Hiçbir şey değiştirme, sadece o anı yaşa. "
                "Bir gün, umarım seni öyle mutlu görebilme şansı olan biri olurum."
            ),
            "trigger_label": "Sadece çok mutluysan aç",
            "order": 100,
        },
        {
            "type": "hidden",
            "title": "Ağlamak zayıflık değil",
            "body": (
                "Bugün ağladıysan, hiç sorun değil.\n\n"
                "Ağlamak içindeki bir şeyleri temizlemek demek. Bir tane derin nefes al. Sonra bir tane daha.\n\n"
                "Sen benim için — ki henüz tam olarak 'benim' değilsin, biliyorum — "
                "en güçlü insanlardan birisin. Ağladığın günde bile.\n\n"
                "Neye ağladıysan sana ihanet etmedi, hislerin geldi. Onları küçümseme. Ama onlarla kaldın kalma."
            ),
            "trigger_label": "Bugün ağladıysan aç",
            "order": 101,
        },
        {
            "type": "hidden",
            "title": "Beni özlediysen",
            "body": (
                "Beni özlediysen — ki eğer öyleyse hafif bir zaferim demektir bu — \n\n"
                "gözünü kapat. Son konuşmamızı hatırla. En son ne demiştin? Ne demiştim?\n\n"
                "İşte oradayım.\n\n"
                "Ve dürüst olmak gerekirse: Ben de seni özlüyorum. \n"
                "Bir dahaki mesajı beklemek zor değil, ama sıkıcı. Belki sen bir şey de yaz. 😊"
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
