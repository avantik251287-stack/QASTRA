import { toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { ensureLanguageFontLoaded, getFontStackForLanguage } from './languages';
import type { ReportLanguage } from './types';

const PAGE_WIDTH_MM = 210; // A4 width
const PAGE_HEIGHT_MM = 297; // A4 height
const MARGIN_X_MM = 12;
const MARGIN_TOP_MM = 12;
const MARGIN_BOTTOM_MM = 15;
const CONTENT_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_X_MM * 2;
const CONTENT_HEIGHT_MM = PAGE_HEIGHT_MM - MARGIN_TOP_MM - MARGIN_BOTTOM_MM;
const BLOCK_GAP_MM = 4.5;

const fontEmbedCssCache = new Map<string, string>();

async function fetchAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function getSafeFontEmbedCss(): Promise<string> {
  try {
    const links = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')
    );
    const cacheKey = links.map((l) => l.href).sort().join('|');
    const cached = fontEmbedCssCache.get(cacheKey);
    if (cached !== undefined) return cached;

    const chunks = await Promise.all(
      links.map(async (link) => {
        try {
          const res = await fetch(link.href, { mode: 'cors' });
          if (!res.ok) return '';
          let css = await res.text();
          const urlMatches = Array.from(new Set(css.match(/https:\/\/[^"')]+/g) || []));
          const replacements = await Promise.all(
            urlMatches.map(async (fontUrl) => ({
              fontUrl,
              dataUrl: await fetchAsDataUrl(fontUrl),
            }))
          );
          for (const { fontUrl, dataUrl } of replacements) {
            if (dataUrl) {
              css = css.split(fontUrl).join(dataUrl);
            }
          }
          return css;
        } catch {
          return '';
        }
      })
    );
    const combined = chunks.filter(Boolean).join('\n');
    fontEmbedCssCache.set(cacheKey, combined);
    return combined;
  } catch {
    return '';
  }
}

async function renderBlockCanvas(
  el: HTMLElement,
  widthPx: number,
  fontEmbedCSS: string,
  fontFamily?: string
): Promise<HTMLCanvasElement> {
  const options = {
    backgroundColor: '#ffffff',
    pixelRatio: 2,
    cacheBust: false,
    width: Math.ceil(widthPx),
    skipFonts: true,
    fontEmbedCSS: fontEmbedCSS || undefined,
    style: {
      margin: '0',
      marginTop: '0',
      marginBottom: '0',
      width: `${Math.ceil(widthPx)}px`,
      boxShadow: 'none',
      ...(fontFamily ? { fontFamily } : {}),
    },
  };

  try {
    return await toCanvas(el, options);
  } catch {
    return await toCanvas(el, { ...options, fontEmbedCSS: undefined, skipFonts: true });
  }
}

function addSlicedCanvas(
  pdf: jsPDF,
  canvas: HTMLCanvasElement,
  cursorYRef: { y: number }
) {
  const pxPerMm = canvas.width / CONTENT_WIDTH_MM;
  let sourceY = 0;

  while (sourceY < canvas.height) {
    const remainingMm = MARGIN_TOP_MM + CONTENT_HEIGHT_MM - cursorYRef.y;
    if (remainingMm < 18) {
      pdf.addPage();
      cursorYRef.y = MARGIN_TOP_MM;
      continue;
    }

    const sliceHeightPx = Math.min(
      canvas.height - sourceY,
      Math.floor(remainingMm * pxPerMm)
    );
    const sliceHeightMm = sliceHeightPx / pxPerMm;

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceHeightPx;
    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        sourceY,
        canvas.width,
        sliceHeightPx,
        0,
        0,
        canvas.width,
        sliceHeightPx
      );
      const dataUrl = sliceCanvas.toDataURL('image/png');
      pdf.addImage(dataUrl, 'PNG', MARGIN_X_MM, cursorYRef.y, CONTENT_WIDTH_MM, sliceHeightMm, undefined, 'FAST');
    }

    sourceY += sliceHeightPx;
    cursorYRef.y += sliceHeightMm;

    if (sourceY < canvas.height) {
      pdf.addPage();
      cursorYRef.y = MARGIN_TOP_MM;
    }
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Exports a DOM report sheet (with English or Hindi Devanagari text and inline SVGs)
 * as a crisp multi-page A4 PDF file download that works inside preview iframes.
 */
export async function exportReportElementToPdf(
  sheetElement: HTMLElement,
  filename: string,
  language: ReportLanguage = 'en'
): Promise<void> {
  await ensureLanguageFontLoaded(language);
  const fontFamily = getFontStackForLanguage(language);

  if ('fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with currently loaded fonts
    }
  }

  const sheetRect = sheetElement.getBoundingClientRect();
  const innerStyle = window.getComputedStyle(sheetElement);
  const padLeft = parseFloat(innerStyle.paddingLeft) || 0;
  const padRight = parseFloat(innerStyle.paddingRight) || 0;
  const contentWidthPx = Math.max(320, sheetRect.width - padLeft - padRight);

  const rawBlocks = Array.from(sheetElement.querySelectorAll<HTMLElement>('[data-pdf-block]'));
  const blocks = rawBlocks.length > 0 ? rawBlocks : [sheetElement];

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const cursor = { y: MARGIN_TOP_MM };
  const fontEmbedCSS = await getSafeFontEmbedCss();

  for (const block of blocks) {
    const isHeading = block.dataset.pdfHeading === 'true';
    const forceBreak = block.dataset.pdfPageBreak === 'true';
    if (forceBreak && cursor.y > MARGIN_TOP_MM + 4) {
      pdf.addPage();
      cursor.y = MARGIN_TOP_MM;
    }

    const canvas = await renderBlockCanvas(block, contentWidthPx, fontEmbedCSS, fontFamily);
    if (canvas.width === 0 || canvas.height === 0) continue;

    const imgHeightMm = (canvas.height / canvas.width) * CONTENT_WIDTH_MM;
    const remainingMm = MARGIN_TOP_MM + CONTENT_HEIGHT_MM - cursor.y;
    const minNeededMm = isHeading ? Math.max(imgHeightMm, 36) : imgHeightMm;

    // Move intact blocks (or section headings that would be orphaned) to next page
    if (
      cursor.y > MARGIN_TOP_MM + 1 &&
      minNeededMm > remainingMm &&
      imgHeightMm <= CONTENT_HEIGHT_MM
    ) {
      pdf.addPage();
      cursor.y = MARGIN_TOP_MM;
    }

    if (imgHeightMm <= CONTENT_HEIGHT_MM) {
      const dataUrl = canvas.toDataURL('image/png');
      pdf.addImage(
        dataUrl,
        'PNG',
        MARGIN_X_MM,
        cursor.y,
        CONTENT_WIDTH_MM,
        imgHeightMm,
        undefined,
        'FAST'
      );
      cursor.y += imgHeightMm + (isHeading ? 2 : BLOCK_GAP_MM);
    } else {
      addSlicedCanvas(pdf, canvas, cursor);
      cursor.y += BLOCK_GAP_MM;
    }
  }

  // Stamp clean page numbers in the bottom margin
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text('Sidereal · Exploratory Astrology & QUBO Report', MARGIN_X_MM, PAGE_HEIGHT_MM - 6);
    pdf.text(
      `Page ${i} of ${totalPages}`,
      PAGE_WIDTH_MM - MARGIN_X_MM,
      PAGE_HEIGHT_MM - 6,
      { align: 'right' }
    );
  }

  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const pdfBlob = pdf.output('blob');
  triggerBlobDownload(pdfBlob, safeName);
}

/**
 * Triggers a reliable HTML file download with DOM attachment and delayed URL revocation.
 */
export function downloadHtmlFile(html: string, filename: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}
