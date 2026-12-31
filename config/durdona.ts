/**
 * Saytdagi hamma matn va sozlamalar shu yerda.
 * Ism, maktub yoki tugma yozuvini o‘zgartirish uchun faqat shu faylni tahrirlang.
 * Portretdagi tillar ro‘yxati alohida: config/greetings.ts
 */
export const site = {
  name: "Durdona",
  /** Oltin harflar bilan yoziladigan asosiy ibora (qatorlarga bo‘lingan). */
  phrase: ["Yangi yiling bilan,", "Durdona!"],

  pageTitle: "Yangi yiling bilan, Durdona!",
  pageDescription: "Durdona uchun yulduzlardan yasalgan Yangi yil tabrigi",

  /** Portret surati: public papkasidagi fayl. */
  photo: "/durdona-2027.jpg",
  /** Suratning ko‘rinadigan qismi (0–1 oralig‘ida). */
  photoCrop: { x: 0.04, y: 0.1, width: 0.9, height: 0.66 },
  /** Kesilgan suratda yuz atrofidagi yorug‘ qism: undan tashqarisi tunga singib ketadi. */
  photoFocus: { x: 0.48, y: 0.52, radiusX: 0.46, radiusY: 0.56, softness: 0.42 },

  music: {
    /** Birinchisi ochilmasa, keyingisi sinab ko‘riladi. */
    sources: ["/audio/snowfall.ogg", "/audio/snowfall.mp3"],
    /** Ovoz balandligi: 0 dan 1 gacha. */
    volume: 0.5,
  },

  intro: {
    /** Kirishdagi tabrik so‘zlari. */
    lines: ["Durdona…", "Qor parchalari orasida sen uchun bir bayram yashiringan…"],
    skip: "O‘tkazib yuborish",
  },

  portrait: {
    subtitle: "{count} ta tilda bitta tilak: yangi yiling bilan",
    hintMouse: "Sichqonchani portret ustida yurgizing, g‘ildirak bilan yaqinlashtiring",
    hintTouch: "Barmog‘ingizni portret ustida yurgizing, ikki barmoq bilan yaqinlashtiring",
    loading: "Portret so‘zlardan terilmoqda…",
    photoError: "Suratni ochib bo‘lmadi. JPG yoki PNG surat tanlab ko‘ring.",
    alt: "Durdonaning turli tillardagi Yangi yil tabriklaridan terilgan portreti",
    languageSuffix: "tili",
    zoomIn: "Yaqinlashtirish",
    zoomOut: "Uzoqlashtirish",
    zoomReset: "Asl o‘lcham",
  },

  buttons: {
    colour: "Ranglash",
    mono: "Oq-qora",
    magic: "Sehrli ko‘rish",
    magicStop: "To‘xtatish",
    pickPhoto: "Surat tanlash",
    originalPhoto: "Asl surat",
    save: "Saqlash",
    saving: "Tayyorlanmoqda…",
    saved: "Tayyor",
    saveError: "Saqlanmadi, qayta urinib ko‘ring",
    letter: "Qirollik maktubi",
    back: "Portretga qaytish",
    musicOn: "Musiqani yoqish",
    musicOff: "Musiqani o‘chirish",
    play: "Harakatni davom ettirish",
    pause: "Harakatni to‘xtatish",
    replay: "Boshidan ko‘rish",
  },

  letter: {
    address: "Durdona uchun",
    open: "Maktubni ochish",
    hint: "Oltin muhrni bosing",
    /** Muhrdagi harf. */
    seal: "D",
    /** Maktub matni: har bir qator alohida xatboshi. */
    paragraphs: [
      "Salom Durdona!",
      "Yangi yil arafasida osmondagi eng yorug‘ yulduzdan bitta tilak so‘radim: sen doim baxtli bo‘l.",
      "Kulging qor parchalaridek beg‘ubor, yo‘ling yulduzlardek yorug‘ bo‘lsin. 2027-yil senga sog‘liq, quvonch va eng go‘zal orzularing ijobatini olib kelsin.",
      "Yangi yiling bilan, Durdona!",
      "Seni sevaman.",
    ],
  },

  png: {
    fileName: "durdona-yangi-yil-2027.png",
    caption: "Yangi yiling bilan, Durdona!",
  },
} as const;
