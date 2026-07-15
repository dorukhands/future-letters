// Translations: Turkish (tr) + Russian (ru)
// Admin panel intentionally not translated — the boyfriend uses it.

export type Lang = "tr" | "ru";

export const translations = {
  tr: {
    // Splash
    hello: "Merhaba Darya.",
    builtFor: "Bu uygulamayı sana doğum günün için hazırladım.",
    littlePieces: "Ama aslında bu bir hediyeden çok,\ngeleceğe bıraktığım küçük parçalar.",
    openCapsule: "Zaman Kapsülünü Aç",

    // Timeline
    appTitle: "Sana Bıraktığım Zaman",
    appSubtitle: "Geleceğe küçük parçalar bıraktım.",
    timeline: "Zaman Çizgisi",
    hiddenLetters: "Gizli Mektuplar",
    hiddenHint: "Tarih yerine duygu. Sadece içinden geldiğinde aç.",
    notYet: "Zamanı gelmedi",
    unlocked: "Açıldı",
    footer: "Darya için. Sonsuza dek.",
    loadError: "Kapsüller yüklenemedi",

    // Countdown
    day: "gün",
    hour: "saat",
    minute: "dakika",
    dayShort: "g",
    hourShort: "s",
    minuteShort: "d",

    // Capsule detail
    back: "Geri",
    notTimeYet: "Zamanı gelmedi",
    notTimeYetMsg: "Bu kapsülün zamanı henüz gelmedi",
    signOff: "— Seni düşünen biri",

    // Love Meter
    loveMeterTitle: "Mini Oyun — Sevgi Ölçer",
    loveMeterInstr: "Aşağıdaki butonu basılı tut. Ne kadar dayanırsan o kadar.",
    loveMeterDone: "%100. Tam olarak böyle seviyorum seni.",
    loveMeterBtn: "Basılı tut",
    loveMeterBtnDone: "Tamam ❤",

    // Memory Quiz
    memoryQuizTitle: "Mini Oyun — Hafıza",
    memoryQuizDone: "Skorun",
    memoryQuizEnd: "Aslında her cevap doğruydu. Her şeyi hatırladım ben de.",
    q1: "Birlikte ilk oturduğumuzda ne içmiştik?",
    q1a: ["Cappuccino", "Türk kahvesi", "Hatırlamıyorum ama önemli değildi"],
    q2: "Sana ilk 'seni seviyorum' dediğimde ne yapıyorduk?",
    q2a: ["Yürüyorduk", "Film izliyorduk", "Hiçbir şey demeden bakışıyorduk"],
    q3: "Doğru cevap nedir?",
    q3a: ["Sevdiğim", "Çok sevdiğim", "Tarif edilemeyecek kadar sevdiğim"],

    // Months
    months: [
      "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
      "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
    ],
    dateFmt: (day: number, monthLabel: string, year: number) => `${day} ${monthLabel} ${year}`,
  },

  ru: {
    // Splash
    hello: "Привет, Дарья.",
    builtFor: "Я создал это приложение для твоего дня рождения.",
    littlePieces: "Но на самом деле это больше, чем подарок —\nмаленькие кусочки, оставленные для будущего.",
    openCapsule: "Открыть капсулу времени",

    // Timeline
    appTitle: "Время, которое я оставил тебе",
    appSubtitle: "Маленькие кусочки, оставленные для будущего.",
    timeline: "Хронология",
    hiddenLetters: "Скрытые письма",
    hiddenHint: "Не даты — чувства. Открывай, только когда почувствуешь.",
    notYet: "Ещё не время",
    unlocked: "Открыто",
    footer: "Для Дарьи. Навсегда.",
    loadError: "Не удалось загрузить капсулы",

    // Countdown
    day: "дн.",
    hour: "ч.",
    minute: "мин.",
    dayShort: "д",
    hourShort: "ч",
    minuteShort: "м",

    // Capsule detail
    back: "Назад",
    notTimeYet: "Ещё не время",
    notTimeYetMsg: "Время этой капсулы ещё не пришло",
    signOff: "— Тот, кто о тебе думает",

    // Love Meter
    loveMeterTitle: "Мини-игра — Измеритель любви",
    loveMeterInstr: "Нажми и удерживай кнопку. Чем дольше держишь — тем выше.",
    loveMeterDone: "100%. Именно так сильно я тебя люблю.",
    loveMeterBtn: "Держи",
    loveMeterBtnDone: "Готово ❤",

    // Memory Quiz
    memoryQuizTitle: "Мини-игра — Память",
    memoryQuizDone: "Твой счёт",
    memoryQuizEnd: "На самом деле все ответы были правильными. Я тоже всё помню.",
    q1: "Что мы пили, когда впервые сели вместе?",
    q1a: ["Капучино", "Турецкий кофе", "Не помню, но это было неважно"],
    q2: "Когда я впервые сказал 'я тебя люблю', что мы делали?",
    q2a: ["Гуляли", "Смотрели фильм", "Ничего не говорили, просто смотрели друг на друга"],
    q3: "Какой ответ правильный?",
    q3a: ["Любил", "Сильно любил", "Любил больше, чем можно описать"],

    // Months
    months: [
      "января", "февраля", "марта", "апреля", "мая", "июня",
      "июля", "августа", "сентября", "октября", "ноября", "декабря",
    ],
    dateFmt: (day: number, monthLabel: string, year: number) => `${day} ${monthLabel} ${year}`,
  },
} as const;

export type Translations = typeof translations.tr;
