# Durdona · 2027

Turli tillardagi “seni sevaman” so‘zlaridan yig‘ilgan interaktiv portret va 2027-yil tabrigi.

## Ishga tushirish

```bash
npm install
npm run dev
```

So‘ng brauzerda <http://localhost:3000> manzilini oching.

Tayyor (tezroq ishlaydigan) holatda ko‘rish:

```bash
npm run build
npm run start
```

## Nimani qayerdan o‘zgartirish mumkin

| Nima | Qayerda |
| --- | --- |
| Ism, kirish so‘zlari, tugmalar, tabrik | `config/durdona.ts` |
| “Seni sevaman” iboralari ro‘yxati | `config/phrases.ts` |
| Rasm | `public/durdona.jpg` (shu nom bilan almashtiring) |
| Rasmning ko‘rinadigan qismi | `config/durdona.ts` ichidagi `photoCrop` |
| Ranglar va joylashuv | `app/globals.css` |

## Tuzilishi

- `components/Experience.tsx`: kirish, portret va yakun orasidagi o‘tishlar
- `components/PortraitCanvas.tsx`, `lib/portrait/`: so‘zlardan portret (Canvas)
- `components/scene/`: yulduzlar, halqalar, uchar so‘zlar, 2027 va mushaklar (Three.js)
- `components/Intro.tsx`, `Controls.tsx`, `Finale.tsx`: matn va tugmalar
- `lib/saveImage.ts`: portretni PNG qilib saqlash

## Bilib qo‘ying

- Portret brauzerning o‘zida chiziladi. Lekin sayt internetga joylansa, `public/durdona.jpg` faylini havolani bilgan har kim ocha oladi.
- Qidiruv tizimlariga saytni ko‘rsatmaslik so‘ralgan (`noindex`), bu parol o‘rnini bosmaydi.
- Qurilmada shrifti yo‘q yozuvlar portretga qo‘shilmaydi, shuning uchun tillar soni turli qurilmada har xil bo‘lishi mumkin.
- WebGL ishlamasa, 3D fon o‘rniga oddiy fon chiqadi, portret ishlayveradi.
# Durdona
