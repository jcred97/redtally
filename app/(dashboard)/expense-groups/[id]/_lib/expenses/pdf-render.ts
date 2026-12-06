import { finished } from "node:stream/promises";
import { setImmediate } from "node:timers/promises";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import LayoutBuilder from "pdfmake/js/LayoutBuilder";
import { normalizePageMargin, normalizePageSize } from "pdfmake/js/PageSize";
import PDFDocument from "pdfmake/js/PDFDocument";
import Renderer from "pdfmake/js/Renderer";
import SVGMeasure from "pdfmake/js/SVGMeasure";
import { drawPageEmoji } from "./pdf-emoji";
import { expensePdfFonts, isExpensePdfFont } from "./pdf-text";

export async function renderExpensePdf(definition: TDocumentDefinitions, hasColorEmoji: boolean, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const size = normalizePageSize(definition.pageSize, definition.pageOrientation);
  const document = new PDFDocument(expensePdfFonts, {}, {}, {}, {
    size: [size.width, size.height],
    autoFirstPage: false,
    bufferPages: false,
    font: null,
    info: { Title: definition.info?.title, Author: definition.info?.author, Creator: "pdfmake", Producer: "pdfmake" },
  }, null, isExpensePdfFont);

  const chunks: Buffer[] = [];
  document.on("data", (chunk: Buffer) => chunks.push(chunk));

  // pdfmake 0.3.14's public printer renders every page before exposing its stream.
  // Lay out the report once so footers know the final page count, then render
  // the current page and its emoji together while PDFKit can still draw on it.
  async function renderPages() {
    const pages = new LayoutBuilder(size, normalizePageMargin(definition.pageMargins ?? 40), new SVGMeasure())
      .layoutDocument(definition.content, document, definition.styles ?? {}, definition.defaultStyle,
        undefined, undefined, definition.footer);
    const renderer = new Renderer(document);
    pages.reverse();
    while (pages.length) {
      const page = pages.pop()!;
      signal?.throwIfAborted();
      renderer.renderPages([page]);
      if (hasColorEmoji) await drawPageEmoji(document, page, signal);
      document.flushPages();
      // Let the stream drain and the request's abort event arrive between pages.
      await setImmediate();
    }
    signal?.throwIfAborted();
    document.end();
  }

  try {
    await Promise.all([finished(document, { cleanup: true }), renderPages()]);
    return Buffer.concat(chunks);
  } finally {
    document.destroy();
  }
}
