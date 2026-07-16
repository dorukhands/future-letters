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
import json
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from pywebpush import webpush, WebPushException

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# ----- DB -----
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

# Admin shared secret (simple gate, this is a single-recipient gift app)
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "dariaforever")

# Push notification config
VAPID_PUBLIC_KEY = os.environ.get("VAPID_PUBLIC_KEY", "")
VAPID_PRIVATE_KEY = os.environ.get("VAPID_PRIVATE_KEY", "")
VAPID_CLAIMS_EMAIL = os.environ.get("VAPID_CLAIMS_EMAIL", "mailto:hello@example.com")
CRON_SECRET = os.environ.get("CRON_SECRET", "change-me")

# Logger — initialized early since some helpers below use it
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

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
        # Invalid date → keep locked. Safer default: don't accidentally expose content.
        return False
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


# ----- Push Notifications -----
class PushKeys(BaseModel):
    p256dh: str
    auth: str


class PushSubscription(BaseModel):
    endpoint: str
    keys: PushKeys
    expirationTime: Optional[int] = None


@api_router.get("/push/public-key")
async def push_public_key():
    """Client calls this to get the VAPID public key before subscribing."""
    return {"key": VAPID_PUBLIC_KEY}


@api_router.post("/push/subscribe")
async def push_subscribe(sub: PushSubscription):
    """Store push subscription so we can notify when a capsule unlocks."""
    doc = {
        "endpoint": sub.endpoint,
        "keys": sub.keys.model_dump(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    # Upsert by endpoint (each device has a unique endpoint)
    await db.push_subs.update_one(
        {"endpoint": sub.endpoint},
        {"$set": doc},
        upsert=True,
    )
    return {"ok": True}


async def _send_push(sub: dict, payload: dict) -> bool:
    """Send a single web push. Returns True on success."""
    try:
        webpush(
            subscription_info={
                "endpoint": sub["endpoint"],
                "keys": sub["keys"],
            },
            data=json.dumps(payload),
            vapid_private_key=VAPID_PRIVATE_KEY,
            vapid_claims={"sub": VAPID_CLAIMS_EMAIL},
        )
        return True
    except WebPushException as e:
        # 404/410 = subscription is gone (user uninstalled). Delete it.
        status = getattr(e.response, "status_code", None) if e.response else None
        if status in (404, 410):
            await db.push_subs.delete_one({"endpoint": sub["endpoint"]})
        logger.warning(f"Push failed for {sub['endpoint'][:60]}...: {e}")
        return False
    except Exception as e:
        logger.warning(f"Push error: {e}")
        return False


@api_router.post("/push/check-and-notify")
async def push_check_and_notify(x_cron_secret: Optional[str] = Header(None)):
    """
    Cron endpoint. Should be hit daily (e.g. 9 AM UTC).
    Finds capsules unlocked in the last 24h that haven't been notified yet,
    and sends a push to all subscribers for each.
    """
    if x_cron_secret != CRON_SECRET:
        raise HTTPException(status_code=401, detail="bad secret")

    now = datetime.now(timezone.utc)
    since = now - timedelta(hours=24)

    # Find newly-unlocked capsules that haven't been notified
    docs = await db.capsules.find(
        {
            "type": "date",
            "notified_at": {"$exists": False},
        },
        {"_id": 0},
    ).to_list(1000)

    unlocked_new = []
    for c in docs:
        iso = c.get("unlock_date")
        if not iso:
            continue
        try:
            d = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        except Exception:
            continue
        # Only pick ones that unlocked in the last 24h
        if since <= d <= now:
            unlocked_new.append(c)

    subs = await db.push_subs.find({}, {"_id": 0}).to_list(1000)

    sent = 0
    for c in unlocked_new:
        payload = {
            "title": "💌 Новая капсула открылась",
            "body": c.get("title", ""),
            "url": "/timeline",
        }
        for s in subs:
            ok = await _send_push(s, payload)
            if ok:
                sent += 1
        # Mark capsule as notified
        await db.capsules.update_one(
            {"id": c["id"]},
            {"$set": {"notified_at": now.isoformat()}},
        )

    return {"ok": True, "unlocked_count": len(unlocked_new), "sent_count": sent, "subscribers": len(subs)}


@api_router.post("/push/test")
async def push_test(authorization: Optional[str] = Header(None)):
    """Admin-only: send a test push to all subscribers."""
    require_admin(authorization)
    subs = await db.push_subs.find({}, {"_id": 0}).to_list(1000)
    payload = {
        "title": "🎉 Тест бильдирим",
        "body": "Push notifications работают!",
        "url": "/timeline",
    }
    sent = 0
    for s in subs:
        if await _send_push(s, payload):
            sent += 1
    return {"ok": True, "sent": sent, "subscribers": len(subs)}



# ----- Seed -----
async def _seed_defaults():
    """Initial capsules — boyfriend can edit through admin."""
    defaults = [
        # Date capsules — flirt tone, not committed relationship
        {
            "type": "date",
            "title": "🎂 С днём рождения, Дарья",
            "body": (
                "Привет, Дарья.\n\n"
                "Сегодня 24 июля. Значит — твой день.\n\n"
                "Маленькое признание: пока я делал это приложение, оно выдавало ошибку 47 раз, "
                "3 раза я хотел закрыть ноутбук и уйти, 1 раз даже ударил по клавишам. "
                "Но всё-таки сделал — потому что ты этого стоишь.\n\n"
                "Я хотел подарить тебе что-нибудь, но… что бы я ни выбрал, ты заслуживаешь большего. "
                "Поэтому я сделал вот это — маленькое место, куда ты можешь заглянуть, когда захочешь, "
                "и найти там немного меня.\n\n"
                "Каждый месяц будет открываться новая капсула. Иногда — записка, иногда — вопрос, "
                "иногда просто одно предложение, чтобы сказать: 'хорошо, что ты есть'.\n\n"
                "Что бы ты сегодня ни делала — надеюсь, ты улыбаешься. Надеюсь, кто-то уже сказал тебе, "
                "какая ты особенная. А если не сказал — говорю я: "
                "ты один из самых особенных дней этого мира, Дарья. С днём рождения.\n\n"
                "P.S.: Когда будешь задувать свечи и загадаешь желание — просто из любопытства, "
                "надеюсь, там и мне нашлось маленькое местечко. 😊"
            ),
            "unlock_date": "2026-07-24T00:00:00+00:00",
            "order": 1,
        },
        {
            "type": "date",
            "title": "Август: лето тебе к лицу",
            "body": (
                "1 августа. Середина лета.\n\n"
                "Надеюсь, ты сейчас где-нибудь у моря. Надеюсь, на твоей коже — запах соли, "
                "в волосах — ветер. Надеюсь, ты устала от солнца и сидишь в тени с мороженым.\n\n"
                "Знаешь, я всегда любил лето. Но с тех пор, как узнал тебя, понял: "
                "лето — вовсе не время года, а какое-то чувство, которое появляется, когда "
                "встречаешь кого-то вроде тебя.\n\n"
                "Береги себя в этом месяце. Пей больше воды. Не забывай про крем. \n"
                "И если куда-то пойдёшь — пришли фото, если захочешь. \n"
                "Мне интересно, как выглядит мир твоими глазами.\n\n"
                "Пусть август будет твоим."
            ),
            "unlock_date": "2026-08-01T00:00:00+00:00",
            "order": 2,
        },
        {
            "type": "date",
            "title": "Сентябрь: новая страница",
            "body": (
                "1 сентября. Лето заканчивается, начинается осень.\n\n"
                "Сентябрь всегда был месяцем начал. Первый день в школе, чистые страницы тетрадей, "
                "тот особенный запах пенала. Месяц, когда чувствуешь: сейчас случится что-то новое.\n\n"
                "В этом месяце хочу спросить тебя об одном:\n"
                "Что бы ты пожелала себе в этом году?\n\n"
                "Если хочешь честный ответ — запиши где-нибудь. В конце месяца посмотри снова. "
                "И увидишь, что сама себе обещала.\n\n"
                "Купи себе в этом месяце маленький подарок. Совсем маленький. Ручку, цветок, кофе. "
                "И на секунду подумай: 'купи и для меня' — этой секунды будет достаточно.\n\n"
                "Пусть сентябрь тебе улыбнётся, Дарья."
            ),
            "unlock_date": "2026-09-01T00:00:00+00:00",
            "order": 3,
        },
        {
            "type": "date",
            "title": "Октябрь: осеннее письмо",
            "body": (
                "1 октября. Листья пожелтели.\n\n"
                "Я не знаю, любишь ли ты осень. Но знаешь, на что она очень похожа? На тебя. "
                "И грустная, и красивая. И спокойная, и живая. И надёжная, и загадочная.\n\n"
                "В этом месяце я собрал маленький список 'Дарья' (в голове). Что в нём?\n"
                "— Тишина, в которой с тобой хорошо\n"
                "— Как ты смеёшься\n"
                "— Как загораются твои глаза, когда ты о чём-то говоришь\n"
                "— То самое первое 'привет'\n\n"
                "Список растёт. Если начну читать вслух — уйдёт целый день. Продолжу в следующем письме.\n\n"
                "Завари себе чай. Посмотри в окно. Посмотри на танец листьев. \n"
                "И на секунду — только на одну — подумай: а каково было бы, если кто-то написал это для тебя?"
            ),
            "unlock_date": "2026-10-01T00:00:00+00:00",
            "order": 4,
        },
        {
            "type": "date",
            "title": "Ноябрь: чтобы прочитать, когда замёрзнешь",
            "body": (
                "1 ноября. Стало холодно, знаю.\n\n"
                "Мне кажется, ты в ноябре мёрзнешь. Руки как лёд, кончики пальцев на ногах красные. "
                "Поэтому я пишу это письмо сейчас — чтобы ты прочитала, когда замёрзнешь.\n\n"
                "Пусть это письмо будет тебе карманной грелкой в холодные дни. \n"
                "Открывай и читай, когда замёрзнешь. Надеюсь, каждый раз внутри становится чуть теплее.\n\n"
                "И чтобы ты знала: ни дня не проходит без того, чтобы я не подумал о слове, "
                "которое могло бы тебя согреть (а ты приходишь мне на ум часто).\n\n"
                "Пусть ноябрь будет к тебе мягким, Дарья."
            ),
            "unlock_date": "2026-11-01T00:00:00+00:00",
            "order": 5,
        },
        {
            "type": "date",
            "title": "Декабрь: последний месяц года",
            "body": (
                "1 декабря. Год заканчивается.\n\n"
                "Каким он для тебя был? Чему научилась, над чем смеялась, о чём плакала?\n\n"
                "Я в этом году понял одно: встреча с кем-то меняет человека. Ты изменила.\n"
                "Никакой драмы, всё просто — я стал больше смеяться. \n"
                "Хотел сказать, что в этом много от тебя.\n\n"
                "Декабрь — месяц тёплых домов, тёплой еды, тёплых пледов. Пойдёт снег — смотри в окно. "
                "Загорятся звёзды — загадай желание. Что именно — буду теряться в догадках, но пусть останется у тебя.\n\n"
                "И прежде чем войдёшь в новый год, знай: я не знаю, что принесёт следующий год. "
                "Но надеюсь, что там будут и главы, связанные со мной. 🕯️\n\n"
                "Как хорошо, что в этом году я тебя встретил."
            ),
            "unlock_date": "2026-12-01T00:00:00+00:00",
            "order": 6,
        },
        # Hidden / mood-triggered capsules — Russian
        {
            "type": "hidden",
            "title": "Счастье тебе к лицу",
            "body": (
                "Я могу представить, что сейчас ты счастлива.\n\n"
                "Твои глаза улыбаются. Плечи расслабились. "
                "Может, ты даже выглядишь немного странно — потому что внутри очень тепло.\n\n"
                "Ничего не меняй, просто побудь в этом моменте. "
                "Однажды я, надеюсь, стану тем, кому повезёт увидеть тебя такой счастливой."
            ),
            "trigger_label": "Открой, только если ты по-настоящему счастлива",
            "order": 100,
        },
        {
            "type": "hidden",
            "title": "Плакать — не слабость",
            "body": (
                "Если сегодня ты плакала — это нормально.\n\n"
                "Слёзы очищают что-то внутри. Сделай глубокий вдох. Потом ещё один.\n\n"
                "Ты — а я знаю, что пока не совсем 'моя' — "
                "один из самых сильных людей. Даже в тот день, когда плачешь.\n\n"
                "То, из-за чего ты плакала, не предало тебя — просто пришли чувства. Не обесценивай их. Но и не оставайся с ними надолго."
            ),
            "trigger_label": "Открой, если сегодня плакала",
            "order": 101,
        },
        {
            "type": "hidden",
            "title": "Если скучаешь по мне",
            "body": (
                "Если ты скучаешь по мне — а если так, значит я слегка выиграл — \n\n"
                "закрой глаза. Вспомни наш последний разговор. Что ты сказала в конце? Что сказал я?\n\n"
                "Вот здесь я и есть.\n\n"
                "И честно: я тоже по тебе скучаю. \n"
                "Ждать следующего сообщения нетрудно, но скучно. Может, ты сама что-нибудь напишешь. 😊"
            ),
            "trigger_label": "Открой, если скучаешь по мне",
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


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
