/**
 * Saytdagi barcha shaxsiy matnlar shu yerda.
 * Ism, kirish so‘zlari yoki tabrikni o‘zgartirish uchun faqat shu faylni tahrirlang.
 */
export const site = {
  name: "Durdona",
  year: "2027",

  /** public papkasidagi rasm. Yangi rasmni shu nom bilan almashtiring. */
  photo: "/durdona.jpg",
  /**
   * Rasmning portretda ko‘rinadigan qismi (0 dan 1 gacha ulushlarda).
   * Butun rasm kerak bo‘lsa: { x: 0, y: 0, width: 1, height: 1 }
   */
  photoCrop: { x: 0.05, y: 0.03, width: 0.9, height: 0.76 },

  pageTitle: "Durdona · 2027",
  pageDescription: "Durdona uchun so‘zlardan to‘qilgan portret.",

  intro: {
    lines: [
      "Durdona…",
      "Senga “sevaman” deb minglab marta yozdim…",
      "…va har bir so‘z senga aylandi.",
    ],
    /** Har bir qator ekranda turadigan vaqt, millisekundda. */
    lineDurations: [2600, 3500, 3600],
    skip: "O‘tkazib yuborish",
  },

  portrait: {
    /** {count} o‘rniga portretda ishlatilgan tillar soni qo‘yiladi. */
    subtitle: "{count} tilda bitta gap: seni sevaman",
    hintMouse: "Sichqonchani portret ustida yuriting: so‘zlar uyg‘onadi",
    hintTouch: "Barmog‘ingizni portret ustida yuriting: so‘zlar uyg‘onadi",
    loading: "So‘zlar yig‘ilmoqda…",
    photoError: "Rasm ochilmadi. public/durdona.jpg faylini tekshiring.",
    alt: "Durdonaning turli tillardagi “seni sevaman” so‘zlaridan yig‘ilgan portreti",
  },

  buttons: {
    colour: "Ranglash",
    mono: "Oq-qora",
    save: "Saqlash",
    saving: "Tayyorlanmoqda…",
    saved: "Tayyor",
    saveError: "Saqlanmadi, qayta urinib ko‘ring",
    finale: "Yangi yil tilagi",
    back: "Portretga qaytish",
  },

  finale: {
    title: "Yangi yiling muborak, Durdona!",
    lines: [
      "2027-yil senga sog‘liq, quvonch va eng go‘zal orzularingni olib kelsin.",
      "Bu yilning ham har kunida seni sevaman.",
    ],
  },

  png: {
    fileName: "durdona-2027.png",
    caption: "Durdona · 2027",
  },

  /** Kirishda va fonda uchib yuradigan so‘zlar. */
  flyingWords: [
    "sevaman",
    "Durdonam",
    "Je t’aime",
    "Ti amo",
    "사랑해",
    "愛してる",
    "Seni sevaman",
    "أحبك",
    "Te quiero",
    "Люблю",
  ],
} as const;
