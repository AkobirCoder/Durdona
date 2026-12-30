/** Bezak shriftining haqiqiy nomi (next/font uni o‘zgartirib beradi). */
export function displayFontFamily() {
  const name = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
  return name ? `${name}, Georgia, serif` : "Georgia, serif";
}

/** Canvas shrift yuklanishini kutmaydi, shuning uchun oldindan yuklab olamiz. */
export async function loadDisplayFont() {
  const family = displayFontFamily();
  try {
    await Promise.all([
      document.fonts.load(`italic 500 40px ${family}`, "Durdona"),
      document.fonts.load(`700 40px ${family}`, "2027"),
    ]);
  } catch {
    // Shrift kelmasa, zaxira shrift ishlatiladi.
  }
  return family;
}
