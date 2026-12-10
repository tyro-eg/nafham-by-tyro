import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

/**
 * PDF pages for the notes viewer. pdf.js is big, so it loads only when a
 * PDF is first opened, never with the rest of the site. The legacy build
 * still runs on older phones and tablets.
 */
type PdfLib = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let pdfLib: Promise<PdfLib> | null = null;

const loadPdfLib = (): Promise<PdfLib> => {
  pdfLib ??= Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
    .then(([lib, worker]) => {
      lib.GlobalWorkerOptions.workerSrc = worker.default;
      return lib;
    })
    .catch((error) => {
      // A failed download can be tried again on the next open
      pdfLib = null;
      throw error;
    });
  return pdfLib;
};

/** The open document, and how to let it go when the viewer closes */
export interface OpenPdf {
  doc: PDFDocumentProxy;
  close: () => void;
}

export const openPdf = async (url: string): Promise<OpenPdf> => {
  const lib = await loadPdfLib();
  const task = lib.getDocument({ url });
  const doc = await task.promise;
  return { doc, close: () => void task.destroy() };
};

/** Width over height of a page */
export const pageAspect = async (
  doc: PDFDocumentProxy,
  pageNumber: number,
): Promise<number> => {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  return viewport.width / viewport.height;
};

/**
 * Draws a page into the canvas at width CSS pixels (sharp on high-density
 * screens). Cancel the returned task when the page changes mid-draw.
 */
export const renderPage = async (
  doc: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  width: number,
): Promise<RenderTask> => {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const viewport = page.getViewport({ scale: (width * ratio) / base.width });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  return page.render({ canvas, viewport });
};
