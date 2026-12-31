# Durdona · Yangi yil 2027

Rangli zarrachalardan yig‘ilgan 3D qish ertagi, 100 dan ortiq tildagi Yangi yil tabrigidan tuzilgan interaktiv portret, ochiladigan beshta sovg‘a va muhrlangan maktub.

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
| Ism, sarlavha, sovg‘a tilaklari, maktub matni, tugmalar | `config/durdona.ts` |
| Tabrikning tarjimalari va til nomlari | `config/greetings.ts` |
| Rasm | `public/durdona-2027.jpg` (shu nom bilan almashtiring) |
| Rasmning ko‘rinadigan qismi | `config/durdona.ts` ichidagi `photoCrop` |
| Musiqa | `public/audio/snowfall.ogg` va `snowfall.mp3` |
| Kirish sahnalarining vaqti | `lib/director.ts` |
| Ranglar va joylashuv | `app/globals.css` |

## Tuzilishi

- `components/Experience.tsx`: kirish, portret, sovg‘alar va maktub orasidagi o‘tishlar
- `components/NewYearIntro.tsx`: kirish sahnasi va o‘tkazish tugmasi
- `components/LoveLetterPortrait.tsx`, `LanguageLabel.tsx`, `lib/portrait/`: so‘zlardan portret (Canvas)
- `components/Title.tsx`: harfma-harf yoziladigan sarlavha
- `components/GiftsView.tsx`, `GiftWish.tsx`, `lib/gifts.ts`: ochiladigan sovg‘alar va tilaklar
- `components/RoyalLetter.tsx`: muhrli konvert va maktub
- `components/scene/`, `lib/shapes/`: chana, bug‘ular, archa, sovg‘alar, uylar, tog‘lar, qor (Three.js)
- `components/AnimationControls.tsx`, `Controls.tsx`: tugmalar

## Bilib qo‘ying

- Tanlangan surat faqat brauzerda ishlanadi, serverga yuborilmaydi.
- Sayt internetga joylansa, `public/` ichidagi suratlarni havolani bilgan har kim ocha oladi. Ochiq GitHub omborida ham shunday.
- Qidiruv tizimlariga saytni ko‘rsatmaslik so‘ralgan (`noindex`), bu parol o‘rnini bosmaydi.
- Brauzerlar musiqani birinchi bosishdan keyingina yangratadi.
- Tarjimalarni ona tilida so‘zlashuvchilar tekshirmagan.
- Qurilmada shrifti yo‘q yozuvlar portretga qo‘shilmaydi, shuning uchun tillar soni turli qurilmada har xil bo‘lishi mumkin.
- WebGL ishlamasa, 3D manzara o‘rniga oddiy fon chiqadi, portret ishlayveradi.

## Musiqa

Kistol, “Snowfall”, CC0: <https://opengameart.org/content/snowfall>
