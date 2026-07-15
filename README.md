# Sana Bıraktığım Zaman — Time I Left For You

A digital time-capsule mobile app deployed as a PWA. Letters and hidden messages unlock on scheduled dates or via mood-triggered actions.

## Architecture
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **Frontend**: Expo Router (React Native for Web), served as static PWA
- **Deployment**: Render.com Blueprint (`render.yaml`)

## Deployment on Render

### 1. Fork/Push to GitHub
Save this repo to your own GitHub account.

### 2. MongoDB Atlas (free)
1. Sign up at https://cloud.mongodb.com
2. Create free **M0 cluster** (any region)
3. **Database Access** → Add User with password (save it!)
4. **Network Access** → Add IP → **Allow from anywhere** (`0.0.0.0/0`)
5. **Connect** → **Drivers** → Copy connection string
   Example: `mongodb+srv://<user>:<pass>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

### 3. Render Blueprint
1. Sign up at https://render.com (use GitHub login)
2. **New +** → **Blueprint**
3. Select your GitHub repo
4. Render reads `render.yaml` automatically
5. When prompted, enter environment variables:
   - `MONGO_URL` — the Atlas connection string from step 2
   - `ADMIN_PASSWORD` — anything you want (default in dev: `dariaforever`)
6. Click **Apply** → deployment starts

### 4. URLs after deploy
- **Frontend (share with Darya):** `https://future-letters-web.onrender.com`
- **Admin (only you):** `https://future-letters-web.onrender.com/admin`
- Backend health: `https://future-letters-backend.onrender.com/api/`

### 5. Add to iPhone home screen
Open the frontend URL in **Safari** → Share → **Add to Home Screen** → Done.

## Local Development
Backend + Frontend + MongoDB are managed by supervisor in the preview container.
```
sudo supervisorctl status
```

## Notes
- Free Render backend sleeps after 15 min idle, wakes ~30 sec on next request. For a personal time-capsule app used briefly each day, this is fine.
- All content (letters, videos, unlock dates) is editable via `/admin`.
