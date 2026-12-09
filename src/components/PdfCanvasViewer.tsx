import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import * as pdfjsWorkerModule from 'pdfjs-dist/build/pdf.worker.min.mjs';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Loader2, Download, AlertCircle, FileText } from 'lucide-react';
import { dataUrlToBlob, downloadFileSafely } from '../utils/fileBlobHelper';

// Configure pdf.js worker:
// 1. Register worker module on globalThis so fake worker / main thread fallback works 100% reliably
//    even on InfinityFree, Apache, or environments where cross-origin workers or .mjs MIME types fail.
// 2. Set workerSrc to Vite's local bundled worker asset for full performance where supported.
if (typeof window !== 'undefined') {
  try {
    (globalThis as any).pdfjsWorker = pdfjsWorkerModule;
  } catch (err) {
    console.warn('Failed to assign global pdfjsWorker:', err);
  }
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;
  } catch (err) {
    console.warn('Failed to assign workerSrc:', err);
  }
}

interface PdfCanvasViewerProps {
  url: string;
  scale?: number;
  onPageCountChange?: (count: number) => void;
  className?: string;
  showEmbeddedControls?: boolean;
}

/**
 * Converts a base64 Data URL to a Uint8Array for direct, high-performance in-memory PDF rendering
 */
function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const binaryString = atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Resolves document loading parameters for pdf.js, converting base64 data URLs
 * or fetching remote URLs to in-memory Uint8Arrays to eliminate CORS and worker issues.
 */
async function getPdfDocParams(cleanUrl: string): Promise<any> {
  if (cleanUrl.startsWith('data:application/pdf') || cleanUrl.startsWith('data:')) {
    try {
      const dataBytes = dataUrlToUint8Array(cleanUrl);
      return { data: dataBytes };
    } catch {
      return { url: cleanUrl };
    }
  }

  // If remote or relative URL, try fetching bytes directly for instant in-memory parsing
  if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://') || cleanUrl.startsWith('/')) {
    try {
      const res = await fetch(cleanUrl);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        return { data: new Uint8Array(buf) };
      }
    } catch (e) {
      console.warn('Direct fetch of PDF url failed, passing URL directly to pdf.js:', e);
    }
  }

  return { url: cleanUrl };
}

/**
 * Renders all pages of a PDF to high-resolution JPEG Data URLs (at 2.0x scale)
 * for crisp, 100% original printing without any extra website text or borders.
 */
export async function renderPdfPagesToDataUrls(url: string, scale = 2.0): Promise<string[]> {
  if (!url || typeof url !== 'string' || !url.trim() || url.trim() === '#') {
    return [];
  }
  const cleanUrl = url.trim();

  try {
    const docParams = await getPdfDocParams(cleanUrl);
    const loadingTask = pdfjsLib.getDocument(docParams);
    const pdf = await loadingTask.promise;
    const dataUrls: string[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const context = canvas.getContext('2d');
      if (context) {
        const renderTask = (page.render as any)({
          canvasContext: context,
          viewport,
        });
        await renderTask.promise;
        dataUrls.push(canvas.toDataURL('image/jpeg', 0.98));
      }
    }
    return dataUrls;
  } catch (err) {
    console.error('Failed to render PDF pages for print:', err);
    return [];
  }
}

export const PdfCanvasViewer: React.FC<PdfCanvasViewerProps> = ({
  url,
  scale = 1.25,
  onPageCountChange,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [useNativeFallback, setUseNativeFallback] = useState(false);
  const [nativeBlobUrl, setNativeBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;
    let loadingTask: any = null;
    let currentRenderTasks: any[] = [];
    let loadedPdf: any = null;
    let createdBlobUrl: string | null = null;

    const renderPdf = async () => {
      if (!url || typeof url !== 'string' || !url.trim() || url.trim() === '#') {
        setLoading(false);
        return;
      }

      const cleanUrl = url.trim();
      setLoading(true);
      setErrorMessage(null);
      setUseNativeFallback(false);

      try {
        const docParams = await getPdfDocParams(cleanUrl);

        loadingTask = pdfjsLib.getDocument(docParams);
        const pdf = await loadingTask.promise;
        loadedPdf = pdf;

        if (isCancelled) return;

        if (onPageCountChange) {
          onPageCountChange(pdf.numPages);
        }

        if (!containerRef.current) return;
        containerRef.current.innerHTML = '';

        const pixelRatio = typeof window !== 'undefined' ? Math.max(window.devicePixelRatio || 1, 1.5) : 1;

        // Render all pages onto clean, ultra-crisp high-DPI canvases
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (isCancelled) break;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale });

          const canvasWrapper = document.createElement('div');
          canvasWrapper.className =
            'mb-5 shadow-lg rounded-sm overflow-hidden bg-white border border-gray-300 max-w-full transition-shadow duration-200';

          const canvas = document.createElement('canvas');
          canvas.className = 'w-full h-auto block';
          
          canvas.width = Math.floor(viewport.width * pixelRatio);
          canvas.height = Math.floor(viewport.height * pixelRatio);
          canvas.style.width = `${viewport.width}px`;
          canvas.style.height = `${viewport.height}px`;

          const context = canvas.getContext('2d');
          canvasWrapper.appendChild(canvas);
          containerRef.current?.appendChild(canvasWrapper);

          if (context) {
            context.scale(pixelRatio, pixelRatio);
            const renderTask = (page.render as any)({
              canvasContext: context,
              viewport: viewport,
            });
            currentRenderTasks.push(renderTask);
            await renderTask.promise;
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          if (err?.name === 'RenderingCancelledException') {
            return;
          }
          console.warn('pdf.js in-canvas render error, checking fallback options:', err);
          let bUrl = cleanUrl;
          if (cleanUrl.startsWith('data:')) {
            try {
              const blob = dataUrlToBlob(cleanUrl);
              bUrl = URL.createObjectURL(blob);
              createdBlobUrl = bUrl;
            } catch (e) {
              console.error('Blob URL creation error:', e);
            }
          }
          setNativeBlobUrl(bUrl);
          setUseNativeFallback(true);
          setErrorMessage('পিডিএফ রেন্ডারে সমস্যা হয়েছে। আপনি সরাসরি ফাইলটি ডাউনলোড করতে পারেন।');
          if (onPageCountChange) {
            onPageCountChange(1);
          }
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    renderPdf();

    return () => {
      isCancelled = true;
      currentRenderTasks.forEach((t) => {
        try {
          t?.cancel?.();
        } catch {}
      });
      try {
        loadingTask?.destroy?.();
      } catch {}
      try {
        loadedPdf?.destroy?.();
      } catch {}
      if (createdBlobUrl) {
        try {
          URL.revokeObjectURL(createdBlobUrl);
        } catch {}
      }
    };
  }, [url, scale, onPageCountChange]);

  return (
    <div className={`w-full flex flex-col items-center ${className}`}>
      {loading && (
        <div className="py-16 flex flex-col items-center justify-center text-[#12432f]">
          <Loader2 className="w-9 h-9 animate-spin mb-3 text-emerald-700" />
          <span className="text-sm font-semibold text-gray-700">পিডিএফ ডকুমেন্ট প্রস্তুত হচ্ছে...</span>
        </div>
      )}

      {useNativeFallback && nativeBlobUrl ? (
        <div className="w-full max-w-3xl flex flex-col items-center my-4 p-4 bg-white rounded-xl border border-gray-300 shadow-sm">
          <div className="w-full flex items-center justify-between pb-3 mb-3 border-b border-gray-200">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
              <FileText className="w-4 h-4 text-emerald-700" />
              <span>পিডিএফ ডকুমেন্ট ভিউয়ার</span>
            </div>
            <button
              type="button"
              onClick={() => downloadFileSafely(url, 'Notice.pdf')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#12432f] hover:bg-[#0e2a20] text-white text-xs font-bold rounded-md transition shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ডাউনলোড করুন</span>
            </button>
          </div>
          <iframe
            src={`${nativeBlobUrl}#toolbar=1&navpanes=0`}
            className="w-full h-[650px] sm:h-[800px] border border-gray-200 rounded-lg shadow-inner bg-white"
            title="PDF Document"
          />
        </div>
      ) : (
        <div ref={containerRef} className="w-full max-w-3xl flex flex-col items-center" />
      )}
    </div>
  );
};
