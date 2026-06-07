# PRD — Sana Bıraktığım Zaman

## Özet
Darya için doğum günü hediyesi olarak hazırlanmış, dijital bir "zaman kapsülü" mobil uygulaması. App Store'a yüklenmeden, web PWA olarak iPhone'da ana ekrana eklenebilir bir biçimde dağıtılır. Mektuplar/videolar tarihler kilitlidir, sadece açılma tarihi geldiğinde okunabilir. Ayrıca duyguya göre tetiklenen gizli mektuplar vardır.

## Hedefler
- Sevdiğine kişiye özel, romantik, sinematik bir deneyim
- Tarihli kapsüller — tarihi gelmeden açılamaz
- Gizli (duygu tetiklemeli) mektuplar her zaman açık
- Sahibi (sevgili) için şifre korumalı admin paneli ile içerik düzenleme
- Anında güncelleme: web tabanlı olduğu için kullanıcı (Darya) her açışında en yeni içeriği görür

## Mimari
- **Backend**: FastAPI + MongoDB (`motor`), `/api` prefix; otomatik seed (10 kapsül)
- **Frontend**: Expo Router (React Native — web PWA olarak servis edilir). Karanlık tema, altın (#D4AF37) vurgular, serif tipografi (Georgia).
- **Auth**: Admin için tek-şifreli token (Bearer). Şifre `ADMIN_PASSWORD` env değişkeninde.

## Ekranlar
1. `/` — Sinematik splash (D logosu + "Merhaba Darya" sırayla beliriyor) → "Zaman Kapsülünü Aç" butonu
2. `/timeline` — Dikey zaman çizgisi, kilitli kapsüllerde geri sayım; altta "Gizli Mektuplar"
3. `/capsule/[id]` — Mektup başlık + metin + (varsa) video + (varsa) mini oyun
4. `/admin` — Şifre korumalı CRUD paneli (Tarihli/Gizli kapsül oluştur, düzenle, sil)

## Veri Modeli (`capsules`)
- `id` (uuid), `type` ("date" | "hidden"), `title`, `body`, `unlock_date` (ISO), `trigger_label`, `video_base64`, `mini_game_type` ("love-meter" | "memory-quiz" | null), `order`, `created_at`

## API
- `GET /api/capsules` — public list (kilitlilerde body gizli)
- `GET /api/capsules/{id}` — kilitlilerde 423 döner
- `POST /api/admin/login` — şifre → token
- `GET/POST/PUT/DELETE /api/admin/capsules[/{id}]` — Bearer token gerekli
- `POST /api/admin/seed` — idempotent seed

## Mini Oyunlar
- **LoveMeter**: butonu basılı tut, %100'e kadar dolan barı izle
- **MemoryQuiz**: 3 soruluk şakacı hafıza oyunu (her cevap "doğru")

## Dağıtım Stratejisi (Updates Sorusu)
Uygulamayı Emergent "Publish" düğmesi ile web olarak yayınla → Darya'ya bağlantıyı gönder → Safari'de "Ana Ekrana Ekle" → uygulama gibi açılır. Sen `/admin`'den mektupları/videoları güncellediğinde, Darya bir sonraki açışında otomatik en güncel halini görür. App Store yok, build derdi yok.

## Test Hesapları
`/app/memory/test_credentials.md` dosyasında.
