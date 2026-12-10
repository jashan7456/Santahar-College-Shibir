/**
 * Utility functions for handling PDF, Image files, Data URLs, Blob URLs,
 * and reliable cross-platform (Mobile + Desktop) viewing, downloading, printing, and opening in new tab.
 */

/**
 * Converts a base64 Data URL to a native JavaScript Blob object.
 */
export function dataUrlToBlob(dataUrl: string): Blob {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) {
      throw new Error('Invalid data URL');
    }
    const header = parts[0];
    const base64Data = parts[1];
    const mimeMatch = header.match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const binaryString = atob(base64Data);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch (err) {
    console.error('Failed to convert data URL to Blob:', err);
    return new Blob([], { type: 'application/octet-stream' });
  }
}

/**
 * Repairs generic/missing MIME headers (e.g. data:application/octet-stream;base64,...)
 * using actual base64 magic bytes or filename extension so PNG/JPG/WebP/PDF always render inline.
 */
export function normalizeDataUrlMime(url: string, fileName?: string): string {
  if (!url || typeof url !== 'string' || !url.startsWith('data:')) {
    return url;
  }
  const commaIdx = url.indexOf(',');
  if (commaIdx === -1) return url;

  const header = url.slice(0, commaIdx);
  const payload = url.slice(commaIdx + 1);
  const trimmedPayload = payload.trimStart();

  let detectedMime = '';
  if (trimmedPayload.startsWith('iVBORw')) detectedMime = 'image/png';
  else if (trimmedPayload.startsWith('/9j/')) detectedMime = 'image/jpeg';
  else if (trimmedPayload.startsWith('R0lGOD')) detectedMime = 'image/gif';
  else if (trimmedPayload.startsWith('UklGR')) detectedMime = 'image/webp';
  else if (trimmedPayload.startsWith('PHN2Zy') || trimmedPayload.startsWith('PD94bW')) detectedMime = 'image/svg+xml';
  else if (trimmedPayload.startsWith('JVBERi')) detectedMime = 'application/pdf';

  if (!detectedMime && fileName) {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.png')) detectedMime = 'image/png';
    else if (/\.(jpe?g)$/i.test(lowerName)) detectedMime = 'image/jpeg';
    else if (lowerName.endsWith('.webp')) detectedMime = 'image/webp';
    else if (lowerName.endsWith('.gif')) detectedMime = 'image/gif';
    else if (lowerName.endsWith('.svg')) detectedMime = 'image/svg+xml';
    else if (lowerName.endsWith('.pdf')) detectedMime = 'application/pdf';
  }

  const currentMimeMatch = header.match(/^data:([^;]+)/i);
  const currentMime = (currentMimeMatch ? currentMimeMatch[1] : '').toLowerCase();
  const isGenericMime =
    !currentMime ||
    currentMime === 'application/octet-stream' ||
    currentMime === 'binary/octet-stream';

  if (detectedMime && (isGenericMime || (detectedMime.startsWith('image/') && !currentMime.startsWith('image/')))) {
    return `data:${detectedMime};base64,${payload}`;
  }
  return url;
}

/**
 * Determines whether a file/attachment or URL is a PDF
 */
export function isPdfFile(urlOrName?: string, type?: string): boolean {
  if (!urlOrName && !type) return false;
  const lower = (urlOrName || '').toLowerCase();
  // Explicit image URI / extension takes precedence even if legacy metadata says 'pdf'
  if (lower.startsWith('data:image')) return false;
  if (lower.startsWith('chunked://') && (lower.includes('image%2f') || lower.includes('image/'))) return false;
  if (/\.(jpg|jpeg|png|webp|gif|svg|bmp)(\?.*)?$/i.test(lower)) return false;

  if (lower.startsWith('data:application/pdf')) return true;
  if (lower.startsWith('chunked://') && (lower.includes('application%2fpdf') || lower.includes('application/pdf'))) return true;
  if (lower.endsWith('.pdf') || lower.includes('.pdf?')) return true;
  if (type === 'pdf') return true;
  return false;
}

/**
 * Determines whether a file/attachment or URL is an Image (JPG, PNG, WebP, etc.)
 */
export function isImageFile(urlOrName?: string, type?: string): boolean {
  if (!urlOrName && !type) return false;
  const lower = (urlOrName || '').toLowerCase();
  if (lower.startsWith('data:image')) return true;
  if (lower.startsWith('chunked://') && (lower.includes('image%2f') || lower.includes('image/'))) return true;
  if (/\.(jpg|jpeg|png|webp|gif|svg|bmp)(\?.*)?$/i.test(lower)) return true;
  if (lower.startsWith('data:application/pdf') || lower.endsWith('.pdf') || lower.includes('.pdf?')) return false;
  if (type === 'image') return true;
  return false;
}

/**
 * Safely opens a file in a new browser tab with proper document title and original filename.
 * Fixes random UUID blob filenames in tab titles and ensures crisp display.
 */
/**
 * Safely opens a file in a new browser tab with proper document title and original filename.
 * Fixes random UUID blob filenames in tab titles, ensures crisp display,
 * and guarantees that pressing print (Ctrl+P or print button) prints ONLY the document itself.
 */
export function openFileInNewTab(fileUrl: string, fileName?: string, isPdf?: boolean): void {
  if (!fileUrl || fileUrl === '#') return;

  let cleanName = (fileName || '').trim();
  if (!cleanName) {
    cleanName = isPdf ? 'Notice.pdf' : 'Notice.jpg';
  } else if (isPdf && !cleanName.toLowerCase().endsWith('.pdf')) {
    cleanName = `${cleanName}.pdf`;
  } else if (!isPdf && !/\.(jpe?g|png|webp|gif|svg|bmp)$/i.test(cleanName)) {
    cleanName = `${cleanName}.jpg`;
  }

  // If it's a data URL, convert to Blob first
  let blobUrl = fileUrl;
  let isBlob = false;
  if (fileUrl.startsWith('data:')) {
    const blob = dataUrlToBlob(fileUrl);
    blobUrl = URL.createObjectURL(blob);
    isBlob = true;
  }

  // Open a new tab and write a standalone document with explicit <title> to prevent random blob UUID in tab
  const viewerWin = window.open('', '_blank');
  if (viewerWin) {
    viewerWin.document.open();
    if (isPdf) {
      viewerWin.document.write(`
        <!DOCTYPE html>
        <html lang="bn">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${cleanName}</title>
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            html, body {
              width: 100%;
              height: 100%;
              overflow: hidden;
              background-color: #323639;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Kalpurush", sans-serif;
            }
            .header-bar {
              position: fixed;
              top: 0;
              left: 0;
              right: 0;
              height: 48px;
              background: #1e293b;
              color: #f8fafc;
              display: flex;
              align-items: center;
              justify-content: space-between;
              padding: 0 16px;
              z-index: 100;
              border-bottom: 1px solid rgba(255, 255, 255, 0.12);
              box-shadow: 0 2px 8px rgba(0,0,0,0.35);
            }
            .title-area {
              display: flex;
              align-items: center;
              gap: 10px;
              min-width: 0;
            }
            .file-name {
              font-size: 13.5px;
              font-weight: 600;
              color: #ffffff;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
              max-width: 60vw;
            }
            .btn-group {
              display: flex;
              align-items: center;
              gap: 8px;
            }
            .btn {
              display: inline-flex;
              align-items: center;
              gap: 6px;
              padding: 6px 14px;
              font-size: 13px;
              font-weight: 600;
              border-radius: 6px;
              text-decoration: none;
              cursor: pointer;
              border: none;
              transition: all 0.15s ease;
            }
            .btn-download {
              background: #c89b3c;
              color: #0e2a20;
            }
            .btn-download:hover {
              background: #d8aa4d;
            }
            .btn-print {
              background: #12432f;
              color: #ffffff;
              border: 1px solid #c89b3c;
            }
            .btn-print:hover {
              background: #1a5c41;
            }
            .viewer-frame {
              position: absolute;
              top: 48px;
              left: 0;
              width: 100%;
              height: calc(100% - 48px);
              border: none;
              background: #525659;
            }

            /* CRITICAL: Hide all header bars, buttons, and extra UI when printing so ONLY the original file is printed */
            @page {
              size: auto;
              margin: 0mm !important;
            }
            @media print {
              .header-bar, .no-print, .btn-group {
                display: none !important;
              }
              html, body {
                background: #ffffff !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
                height: 100% !important;
              }
              .viewer-frame {
                position: static !important;
                top: 0 !important;
                width: 100% !important;
                height: 100% !important;
                background: #ffffff !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="header-bar no-print">
            <div class="title-area">
              <span style="font-size: 17px;">📄</span>
              <span class="file-name" title="${cleanName}">${cleanName}</span>
            </div>
            <div class="btn-group">
              <a href="${blobUrl}" download="${cleanName}" class="btn btn-download">
                <span>⬇️ ডাউনলোড</span>
              </a>
              <button onclick="try{document.getElementById('pdfFrame').contentWindow.print()}catch(e){window.print()}" class="btn btn-print no-print">
                <span>🖨️ প্রিন্ট</span>
              </button>
            </div>
          </div>
          <iframe id="pdfFrame" class="viewer-frame" src="${blobUrl}#title=${encodeURIComponent(cleanName)}&filename=${encodeURIComponent(cleanName)}" title="${cleanName}"></iframe>
        </body>
        </html>
      `);
      viewerWin.document.close();
      if (isBlob) {
        setTimeout(() => URL.revokeObjectURL(blobUrl), 300000);
      }
      return;
    } else {
      // Standalone Image viewer with proper document title
      viewerWin.document.write(`
        <!DOCTYPE html>
        <html lang="bn">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${cleanName}</title>
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              background-color: #0f172a;
              color: #f8fafc;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              min-height: 100vh;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              padding: 20px;
            }
            .toolbar {
              position: fixed;
              top: 14px;
              left: 50%;
              transform: translateX(-50%);
              background: rgba(30, 41, 59, 0.95);
              backdrop-filter: blur(8px);
              border: 1px solid rgba(255,255,255,0.18);
              padding: 8px 22px;
              border-radius: 9999px;
              display: flex;
              align-items: center;
              gap: 16px;
              font-size: 13px;
              z-index: 50;
              box-shadow: 0 4px 16px rgba(0,0,0,0.5);
              max-width: 90vw;
            }
            .file-name {
              color: #fff;
              font-weight: 600;
              max-width: 45vw;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .btn {
              display: inline-flex;
              align-items: center;
              gap: 6px;
              padding: 5px 12px;
              font-size: 12.5px;
              font-weight: 600;
              border-radius: 6px;
              text-decoration: none;
              cursor: pointer;
              border: none;
            }
            .btn-download {
              background: #c89b3c;
              color: #0e2a20;
            }
            .btn-print {
              background: #12432f;
              color: #ffffff;
            }
            .img-container {
              display: flex;
              justify-content: center;
              align-items: center;
              max-width: 100%;
              margin-top: 50px;
            }
            img {
              max-width: 95vw;
              max-height: 85vh;
              object-fit: contain;
              border-radius: 8px;
              box-shadow: 0 12px 36px rgba(0,0,0,0.7);
              background: #ffffff;
            }

            /* Hide all toolbars and UI when printing image so ONLY the image is printed */
            @page {
              size: auto;
              margin: 0mm !important;
            }
            @media print {
              .toolbar, .no-print {
                display: none !important;
              }
              body {
                background: #ffffff !important;
                padding: 0 !important;
                margin: 0 !important;
                display: block !important;
              }
              .img-container {
                margin: 0 !important;
                padding: 0 !important;
              }
              img {
                max-width: 100% !important;
                max-height: 100% !important;
                border-radius: 0 !important;
                box-shadow: none !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="toolbar no-print">
            <span>🖼️</span>
            <span class="file-name" title="${cleanName}">${cleanName}</span>
            <a href="${blobUrl}" download="${cleanName}" class="btn btn-download">⬇️ ডাউনলোড</a>
            <button onclick="window.print()" class="btn btn-print no-print">🖨️ প্রিন্ট</button>
          </div>
          <div class="img-container">
            <img src="${blobUrl}" alt="${cleanName}" />
          </div>
        </body>
        </html>
      `);
      viewerWin.document.close();
      if (isBlob) {
        setTimeout(() => URL.revokeObjectURL(blobUrl), 300000);
      }
      return;
    }
  }

  // Fallback if window.open was blocked by popup blocker
  const a = document.createElement('a');
  a.href = blobUrl;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.download = cleanName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (isBlob) {
    setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
  }
}

/**
 * Safely downloads the original PDF or Image file with its proper filename.
 */
export function downloadFileSafely(fileUrl: string, fileName: string): void {
  if (!fileUrl || fileUrl === '#') return;

  let downloadUrl = fileUrl;
  let isBlob = false;

  // Ensure clean filename
  const cleanName = (fileName || 'download').trim().replace(/[/\\?%*:|"<>]/g, '_');

  if (fileUrl.startsWith('data:')) {
    const blob = dataUrlToBlob(fileUrl);
    downloadUrl = URL.createObjectURL(blob);
    isBlob = true;
  }

  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = cleanName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (isBlob) {
    setTimeout(() => {
      URL.revokeObjectURL(downloadUrl);
    }, 60000);
  }
}

/**
 * Opens a dedicated, clean, standalone print window containing ONLY the printable document pages.
 * Never prints the main application window or surrounding interface.
 */
function openCleanPrintWindow(htmlContent: string, title?: string): void {
  try {
    const printWin = window.open('', '_blank', 'width=850,height=1000');
    if (!printWin) return;
    printWin.document.open();
    printWin.document.write(`
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8" />
        <title>${title || 'প্রিন্ট'}</title>
        <style>
          @page { size: auto; margin: 0mm !important; }
          *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            width: 100% !important;
          }
          .print-page {
            width: 100%;
            page-break-after: always;
            break-after: page;
            display: block;
            background: #ffffff;
          }
          .print-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
          img {
            width: 100%;
            max-width: 100%;
            height: auto;
            display: block;
            margin: 0 auto;
          }
          @media print {
            .no-print { display: none !important; }
            .print-page { page-break-after: always !important; break-after: page !important; }
            .print-page:last-child { page-break-after: auto !important; break-after: auto !important; }
          }
        </style>
      </head>
      <body>
        ${htmlContent}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
  } catch (err) {
    console.error('Failed to open clean print window:', err);
  }
}

/**
 * Prints HTML content cleanly inside an invisible offscreen iframe.
 * Triggers the browser's native print popup directly over the current view
 * without opening any new tab or window, and with ZERO website text/elements.
 */
export function printHtmlViaHiddenIframe(htmlContent: string, title?: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      // Remove any leftover print frames from previous actions
      const existing = document.getElementById('notice-print-hidden-frame');
      if (existing) {
        existing.remove();
      }

      const iframe = document.createElement('iframe');
      iframe.id = 'notice-print-hidden-frame';
      // Use fixed off-screen positioning so browser builds full render tree
      iframe.setAttribute(
        'style',
        'position: fixed; top: -9999px; left: -9999px; width: 850px; height: 1100px; border: 0; opacity: 0; pointer-events: none; z-index: -9999;'
      );
      document.body.appendChild(iframe);

      const frameDoc = iframe.contentWindow?.document;
      if (!frameDoc) {
        // Fallback: Open clean popup (NEVER print main app window)
        openCleanPrintWindow(htmlContent, title);
        resolve(true);
        return;
      }

      frameDoc.open();
      frameDoc.write(`
        <!DOCTYPE html>
        <html lang="bn">
        <head>
          <meta charset="utf-8" />
          <title>${title || 'প্রিন্ট'}</title>
          <style>
            @page {
              size: auto;
              margin: 0mm !important;
            }
            *, *::before, *::after {
              box-sizing: border-box;
              margin: 0;
              padding: 0;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              color: #000000 !important;
              width: 100% !important;
            }
            .print-page {
              width: 100%;
              page-break-after: always;
              break-after: page;
              margin: 0;
              padding: 0;
              display: block;
              background: #ffffff;
            }
            .print-page:last-child {
              page-break-after: auto;
              break-after: auto;
            }
            img {
              width: 100%;
              max-width: 100%;
              height: auto;
              display: block;
              margin: 0 auto;
            }
            @media print {
              @page {
                size: auto;
                margin: 0mm !important;
              }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
              }
              .no-print {
                display: none !important;
              }
              .print-page {
                page-break-after: always !important;
                break-after: page !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              .print-page:last-child {
                page-break-after: auto !important;
                break-after: auto !important;
              }
              img {
                width: 100% !important;
                max-width: 100% !important;
                height: auto !important;
                display: block !important;
                margin: 0 !important;
              }
            }
          </style>
        </head>
        <body>
          ${htmlContent}
        </body>
        </html>
      `);
      frameDoc.close();

      const images = Array.from(frameDoc.querySelectorAll('img'));
      const triggerPrint = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          resolve(true);
        } catch (e) {
          console.warn('Iframe print failed, falling back to clean print popup:', e);
          openCleanPrintWindow(htmlContent, title);
          resolve(true);
        } finally {
          setTimeout(() => {
            iframe.remove();
          }, 60000);
        }
      };

      if (images.length === 0) {
        setTimeout(triggerPrint, 250);
      } else {
        let loadedCount = 0;
        const total = images.length;
        const checkDone = () => {
          loadedCount++;
          if (loadedCount >= total) {
            setTimeout(triggerPrint, 250);
          }
        };

        images.forEach((img) => {
          if (img.complete) {
            checkDone();
          } else {
            img.onload = checkDone;
            img.onerror = checkDone;
          }
        });

        setTimeout(() => {
          if (loadedCount < total) {
            triggerPrint();
          }
        }, 1500);
      }
    } catch (err) {
      console.error('Error in printHtmlViaHiddenIframe:', err);
      openCleanPrintWindow(htmlContent, title);
      resolve(true);
    }
  });
}

/**
 * Prints the document or image cleanly without ever printing the main application.
 */
export function printFileSafely(fileUrl: string, title: string, isPdf: boolean): void {
  if (!fileUrl || fileUrl === '#') {
    return;
  }

  const cleanTitle = title || 'ডকুমেন্ট';

  if (!isPdf) {
    let imgSrc = fileUrl;
    let isBlob = false;
    if (fileUrl.startsWith('data:')) {
      const blob = dataUrlToBlob(fileUrl);
      imgSrc = URL.createObjectURL(blob);
      isBlob = true;
    }

    const html = `<div class="print-page"><img src="${imgSrc}" alt="${cleanTitle}" /></div>`;
    printHtmlViaHiddenIframe(html, cleanTitle).then(() => {
      if (isBlob) {
        setTimeout(() => URL.revokeObjectURL(imgSrc), 60000);
      }
    });
  } else {
    // PDF fallback: Open in clean print window
    openFileInNewTab(fileUrl, cleanTitle, true);
  }
}

/**
 * Formats notice title so that it never displays as an ugly raw file name
 * e.g. "Notice_2024_HSC.pdf" -> "Notice 2024 HSC"
 */
export function formatNoticeDisplayTitle(title?: string): string {
  if (!title) return 'বিজ্ঞপ্তি';
  let clean = title.trim();
  // Strip file extensions if someone used filename as title
  clean = clean.replace(/\.(pdf|jpe?g|png|webp|bmp|gif|docx?)$/i, '');
  // Replace underscores with spaces if it looks like a filename
  if (clean.includes('_') && !clean.includes(' ')) {
    clean = clean.replace(/_/g, ' ');
  }
  return clean || 'বিজ্ঞপ্তি';
}

/**
 * Directly prints an original PDF file via clean window/iframe without any synthetic text or wrappers.
 */
export function printDirectPdfFile(fileUrl: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      let src = fileUrl;
      let isBlob = false;
      if (fileUrl.startsWith('data:')) {
        const blob = dataUrlToBlob(fileUrl);
        src = URL.createObjectURL(blob);
        isBlob = true;
      }

      const existing = document.getElementById('notice-direct-pdf-iframe');
      if (existing) existing.remove();

      const iframe = document.createElement('iframe');
      iframe.id = 'notice-direct-pdf-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      iframe.src = src;
      document.body.appendChild(iframe);

      const trigger = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          resolve(true);
        } catch {
          window.open(src, '_blank');
          resolve(false);
        } finally {
          setTimeout(() => {
            iframe.remove();
            if (isBlob) URL.revokeObjectURL(src);
          }, 60000);
        }
      };

      iframe.onload = () => setTimeout(trigger, 400);
      setTimeout(trigger, 1500);
    } catch (err) {
      console.error('Direct PDF iframe print error:', err);
      resolve(false);
    }
  });
}
