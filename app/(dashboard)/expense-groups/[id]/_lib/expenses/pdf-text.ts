import path from "node:path";
import type { ContentText } from "pdfmake/interfaces";

const robotoDirectory = path.join(process.cwd(), "node_modules/pdfmake/fonts/Roboto");

function fallbackFace(filename: string) {
  const file = path.join(process.cwd(), "server/pdf/fonts", filename);
  // Unicode in bold expense headings uses the same regular fallback face.
  return { normal: file, bold: file, italics: file, bolditalics: file };
}

export const expensePdfFonts = {
  Roboto: {
    normal: path.join(robotoDirectory, "Roboto-Regular.ttf"),
    bold: path.join(robotoDirectory, "Roboto-Medium.ttf"),
    italics: path.join(robotoDirectory, "Roboto-Italic.ttf"),
    bolditalics: path.join(robotoDirectory, "Roboto-MediumItalic.ttf"),
  },
  NotoCJK: fallbackFace("NotoSansCJKjp-Regular.otf"),
  NotoEmoji: fallbackFace("NotoEmoji.ttf"),
  OpenMoji: fallbackFace("OpenMoji-black-glyf.ttf"),
};
const allowedFiles = new Set(Object.values(expensePdfFonts).flatMap((face) => Object.values(face)));
export const isExpensePdfFont = (file: string) => allowedFiles.has(file);

const graphemes = new Intl.Segmenter("und", { granularity: "grapheme" });
const emojiPattern = /[\p{Emoji_Presentation}\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u;
const flagOrKeycapPattern = /[\p{Regional_Indicator}\u20e3\u{e0020}-\u{e007f}]/u;
const cjkPattern = /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\p{Script_Extensions=Hangul}\p{Script_Extensions=Bopomofo}\u2e80-\u303f\u31c0-\u31ef\ufe10-\ufe1f\ufe30-\ufe4f\uff00-\uffef]/u;

export function createPdfText() {
  let usesOpenMoji = false;
  let colorEmoji = false;

  function text(value: string): ContentText[] {
    if (!emojiPattern.test(value) && !cjkPattern.test(value)) return [{ text: value, font: "Roboto" }];
    const runs: ContentText[] = [];
    for (const { segment } of graphemes.segment(value)) {
      // OpenMoji keeps distinct skin-tone/ZWJ glyphs, but its monochrome font
      // has empty keycaps and plain rectangles for flags. Noto supplies those.
      const emoji = emojiPattern.test(segment);
      // An explicit text-presentation selector keeps the monochrome symbol.
      const colored = emoji && !segment.includes("\uFE0E");
      if (colored) colorEmoji = true;
      const font = emoji ? (flagOrKeycapPattern.test(segment) ? "NotoEmoji" : "OpenMoji")
        : cjkPattern.test(segment) ? "NotoCJK" : "Roboto";
      if (colored || font === "OpenMoji") usesOpenMoji = true;
      const previous = runs.at(-1);
      // Keep emoji sequences intact for shaping, but let adjacent emoji wrap.
      if (!emoji && previous?.font === font) {
        previous.text += segment;
      } else {
        // Keep an invisible Unicode text layer beneath the vector color artwork
        // so selecting and copying expenses continues to include their emoji.
        runs.push({ text: segment, font, ...(emoji ? { noWrap: true } : {}), ...(colored ? { opacity: 0 } : {}) });
      }
    }
    return runs;
  }

  return {
    text,
    hasColorEmoji: () => colorEmoji,
    usesOpenMoji: () => usesOpenMoji,
  };
}
