// The expense report uses these internal APIs from the pinned pdfmake 0.3.14.
declare module "pdfmake/js/PDFDocument" {
  const PDFDocument: new (
    fonts: import("pdfmake/interfaces").TFontDictionary,
    images: object,
    patterns: object,
    attachments: object,
    options: Omit<PDFKit.PDFDocumentOptions, "font"> & { font: null },
    virtualFileSystem: null,
    allowLocalFile: (filename: string) => boolean,
  ) => PDFKit.PDFDocument;
  export default PDFDocument;
}

declare module "pdfmake/js/PageSize" {
  type Definition = import("pdfmake/interfaces").TDocumentDefinitions;
  export function normalizePageSize(size: Definition["pageSize"], orientation: Definition["pageOrientation"]):
    { width: number; height: number; orientation: string };
  export function normalizePageMargin(margins: import("pdfmake/interfaces").Margins):
    { left: number; top: number; right: number; bottom: number };
}

declare module "pdfmake/js/SVGMeasure" {
  export default class SVGMeasure {}
}

declare module "pdfmake/js/LayoutBuilder" {
  type Definition = import("pdfmake/interfaces").TDocumentDefinitions;
  type Page = import("@/app/(dashboard)/expense-groups/[id]/_lib/expenses/pdf-emoji").LayoutPage;
  export default class LayoutBuilder {
    constructor(size: ReturnType<typeof import("pdfmake/js/PageSize").normalizePageSize>,
      margins: ReturnType<typeof import("pdfmake/js/PageSize").normalizePageMargin>,
      svgMeasure: import("pdfmake/js/SVGMeasure").default);
    layoutDocument(content: Definition["content"], document: PDFKit.PDFDocument, styles: Definition["styles"],
      defaultStyle: Definition["defaultStyle"], background: undefined, header: undefined,
      footer: Definition["footer"]): Page[];
  }
}

declare module "pdfmake/js/Renderer" {
  type Page = import("@/app/(dashboard)/expense-groups/[id]/_lib/expenses/pdf-emoji").LayoutPage;
  export default class Renderer {
    constructor(document: PDFKit.PDFDocument);
    renderPages(pages: Page[]): void;
  }
}
