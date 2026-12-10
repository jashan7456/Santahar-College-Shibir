import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { CollegeNotice, NoticeAttachment } from '../types';
import {
  X,
  Download,
  Printer,
  FileText,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Image as ImageIcon,
  Calendar,
  Tag,
  Building2,
  FileCheck,
  Loader2,
} from 'lucide-react';
import {
  isPdfFile,
  isImageFile,
  openFileInNewTab,
  downloadFileSafely,
  printFileSafely,
  printHtmlViaHiddenIframe,
  printDirectPdfFile,
  dataUrlToBlob,
  formatNoticeDisplayTitle,
  normalizeDataUrlMime,
} from '../utils/fileBlobHelper';
import { PdfCanvasViewer, renderPdfPagesToDataUrls } from './PdfCanvasViewer';
import { downloadNoticePdf } from '../utils/pdfDownloader';
import { resolveChunkedUrl } from '../utils/firebaseSync';

interface NoticePdfModalProps {
  notice: CollegeNotice | null;
  onClose: () => void;
  collegeName?: string;
  sourceNote?: string;
}

export const NoticePdfModal: React.FC<NoticePdfModalProps> = ({
  notice,
  onClose,
  collegeName = 'সান্তাহার সরকারি কলেজ',
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [activeAttachmentIndex, setActiveAttachmentIndex] = useState<number>(0);
  const [pdfPageCount, setPdfPageCount] = useState<number>(0);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [isResolvingAttachment, setIsResolvingAttachment] = useState<boolean>(false);
  const [imageLoadError, setImageLoadError] = useState<boolean>(false);
  const [resolveAttempt, setResolveAttempt] = useState<number>(0);

  // Normalize attachments list from notice
  const attachments: NoticeAttachment[] = useMemo(() => {
    if (!notice) return [];
    const fallbackUrl =
      notice.fileUrl && notice.fileUrl.trim() !== '' && notice.fileUrl.trim() !== '#'
        ? notice.fileUrl
        : '';

    if (notice.attachments && notice.attachments.length > 0) {
      return notice.attachments.map((att, idx) => {
        const cleanAttUrl =
          att.url && att.url.trim() !== '' && att.url.trim() !== '#'
            ? att.url
            : idx === 0 && fallbackUrl
            ? fallbackUrl
            : att.url;
        return {
          ...att,
          url: cleanAttUrl,
        };
      });
    }
    // Fallback if notice has a single fileUrl or fileName
    if (fallbackUrl) {
      const isPdf = isPdfFile(notice.fileName || fallbackUrl);
      return [
        {
          id: 'fallback-att-1',
          name: notice.fileName || (isPdf ? 'Notice.pdf' : 'Notice_Image.png'),
          type: isPdf ? 'pdf' : 'image',
          url: fallbackUrl,
        },
      ];
    }
    return [];
  }, [notice]);

  const currentAttachment: NoticeAttachment | undefined =
    attachments[activeAttachmentIndex] || attachments[0];

  const rawAttachmentUrl = currentAttachment?.url || '';

  // Resolve chunked:// Firestore attachment URLs and repair generic MIME headers when needed
  useEffect(() => {
    let cancelled = false;
    setImageLoadError(false);

    if (!rawAttachmentUrl || rawAttachmentUrl === '#') {
      setResolvedUrl('');
      setIsResolvingAttachment(false);
      return;
    }
    if (!rawAttachmentUrl.startsWith('chunked://')) {
      setResolvedUrl(normalizeDataUrlMime(rawAttachmentUrl, currentAttachment?.name));
      setIsResolvingAttachment(false);
      return;
    }
    setIsResolvingAttachment(true);
    resolveChunkedUrl(rawAttachmentUrl)
      .then((res) => {
        if (!cancelled) {
          setResolvedUrl(normalizeDataUrlMime(res, currentAttachment?.name));
          setIsResolvingAttachment(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedUrl(rawAttachmentUrl);
          setIsResolvingAttachment(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [rawAttachmentUrl, currentAttachment?.name, resolveAttempt]);

  // Reset state when notice changes
  useEffect(() => {
    setActiveAttachmentIndex(0);
    setZoomLevel(100);
    setPdfPageCount(0);
    setImageLoadError(false);
    setResolveAttempt(0);
  }, [notice?.id]);

  const handlePageCountChange = useCallback((count: number) => {
    setPdfPageCount(count);
  }, []);

  if (!notice) return null;

  const candidateUrl =
    resolvedUrl ||
    (rawAttachmentUrl && !rawAttachmentUrl.startsWith('chunked://')
      ? normalizeDataUrlMime(rawAttachmentUrl, currentAttachment?.name)
      : '');

  const isUnresolvedChunk = Boolean(candidateUrl && candidateUrl.startsWith('chunked://'));
  const effectiveUrl = isUnresolvedChunk ? '' : candidateUrl;

  const hasAttachment = Boolean(
    currentAttachment &&
    rawAttachmentUrl &&
    typeof rawAttachmentUrl === 'string' &&
    rawAttachmentUrl.trim() !== '' &&
    rawAttachmentUrl.trim() !== '#'
  );

  // Detect Image BEFORE PDF so PNGs/images never get misrouted to pdf.js
  const isCurrentImage = Boolean(
    currentAttachment &&
    (isImageFile(effectiveUrl || rawAttachmentUrl, undefined) ||
      isImageFile(currentAttachment.name, currentAttachment.type) ||
      (typeof effectiveUrl === 'string' && effectiveUrl.startsWith('data:image')))
  );

  const isCurrentPdf = Boolean(
    !isCurrentImage &&
    currentAttachment &&
    (isPdfFile(effectiveUrl || rawAttachmentUrl, undefined) ||
      isPdfFile(currentAttachment.name, currentAttachment.type) ||
      (typeof effectiveUrl === 'string' && effectiveUrl.startsWith('data:application/pdf')))
  );

  const displayTitle = formatNoticeDisplayTitle(notice.title);

  // Action handlers
  const handleDownload = async () => {
    if (hasAttachment && currentAttachment) {
      const targetUrl = normalizeDataUrlMime(
        effectiveUrl || (await resolveChunkedUrl(currentAttachment.url)),
        currentAttachment.name
      );
      const imageExt = targetUrl.startsWith('data:image/png')
        ? 'png'
        : targetUrl.startsWith('data:image/webp')
        ? 'webp'
        : 'jpg';
      const extension = isCurrentPdf ? 'pdf' : imageExt;
      const defaultName = `${displayTitle}.${extension}`;
      downloadFileSafely(targetUrl, currentAttachment.name || defaultName);
    } else {
      await downloadNoticePdf(notice, collegeName);
    }
  };

  const printLetterheadNotice = () => {
    const html = `
      <div class="print-page" style="padding: 24px; max-width: 750px; margin: 0 auto; border: 1px solid #d1d5db; border-radius: 6px;">
        <div style="text-align: center; border-bottom: 2px solid #12432f; padding-bottom: 14px; margin-bottom: 20px;">
          <h2 style="margin: 0; color: #12432f; font-size: 22px; font-weight: bold;">${collegeName}</h2>
          <p style="margin: 4px 0 0 0; color: #4b5563; font-size: 13px;">কলেজ প্রশাসন ও নোটিশ বোর্ড</p>
          <div style="display: flex; justify-content: space-between; margin-top: 14px; font-size: 12px; color: #374151; border-top: 1px dashed #d1d5db; padding-top: 8px;">
            <span>তারিখ: <strong>${notice.date}</strong></span>
            <span>ক্যাটাগরি: <strong>${notice.category}</strong></span>
          </div>
        </div>
        <div style="margin: 24px 0;">
          <h3 style="font-size: 17px; color: #111827; margin-bottom: 12px; border-left: 4px solid #c89b3c; padding-left: 10px;">
            বিজ্ঞপ্তি: ${displayTitle}
          </h3>
          <div style="font-size: 14px; line-height: 1.8; color: #1f2937; white-space: pre-line;">
            ${notice.content || 'সান্তাহার সরকারি কলেজের উল্লেখিত বিজ্ঞপ্তিটি সংশ্লিষ্ট সকল শিক্ষার্থী, শিক্ষক ও কর্মচারীদের জ্ঞাতার্থে জারি করা হলো।'}
          </div>
        </div>
        <div style="margin-top: 50px; display: flex; justify-content: flex-end;">
          <div style="text-align: center; border-top: 1px solid #4b5563; width: 170px; padding-top: 6px; font-size: 12px; color: #374151;">
            অধ্যক্ষ / প্রশাসন<br/>${collegeName}
          </div>
        </div>
      </div>
    `;
    printHtmlViaHiddenIframe(html, displayTitle);
  };

  const handlePrint = async () => {
    if (isPrinting) return;
    setIsPrinting(true);

    try {
      const printSourceUrl =
        effectiveUrl ||
        (currentAttachment?.url ? await resolveChunkedUrl(currentAttachment.url) : '');

      if (hasAttachment && printSourceUrl) {
        let exactName = (currentAttachment?.name || notice.fileName || displayTitle).trim();
        if (isCurrentPdf && !exactName.toLowerCase().endsWith('.pdf')) {
          exactName = `${exactName}.pdf`;
        }

        if (isCurrentPdf) {
          // ১. প্রথমে স্ক্রিনে রেন্ডার হওয়া ক্যানভাস থেকে সরাসরি পেজগুলো নেয়া (একদম অরিজিনাল ফাইল, কোনো বাড়তি টেক্সট বা ওয়েবসাইট এলিমেন্ট ছাড়া)
          const canvases = Array.from(
            document.querySelectorAll('#notice-pdf-canvas-container canvas')
          ) as HTMLCanvasElement[];

          if (canvases.length > 0) {
            const html = canvases
              .map(
                (c, idx) =>
                  `<div class="print-page"><img src="${c.toDataURL('image/jpeg', 0.98)}" alt="পৃষ্ঠা ${idx + 1}" /></div>`
              )
              .join('');
            await printHtmlViaHiddenIframe(html, exactName);
            return;
          }

          // ২. ক্যানভাস তখনও প্রস্তুত না থাকলে renderPdfPagesToDataUrls দিয়ে সব পেজ হাই-রেজুলেশনে রেন্ডার করা (শতভাগ অরিজিনাল ফাইল)
          try {
            const pagesDataUrls = await renderPdfPagesToDataUrls(printSourceUrl, 2.0);
            if (pagesDataUrls.length > 0) {
              const html = pagesDataUrls
                .map(
                  (url, idx) =>
                    `<div class="print-page"><img src="${url}" alt="পৃষ্ঠা ${idx + 1}" /></div>`
                )
                .join('');
              await printHtmlViaHiddenIframe(html, exactName);
              return;
            }
          } catch (renderErr) {
            console.warn('renderPdfPagesToDataUrls failed:', renderErr);
          }

          // ৩. ব্যাকআপ: সরাসরি PDF প্রিন্ট
          await printDirectPdfFile(printSourceUrl);
        } else {
          // ইমেজ ফাইল: কোনো বাড়তি টেক্সট ছাড়া শুধুমাত্র মূল ইমেজটি প্রিন্ট করা
          let imgSrc = printSourceUrl;
          let isBlob = false;
          if (printSourceUrl.startsWith('data:')) {
            const blob = dataUrlToBlob(printSourceUrl);
            imgSrc = URL.createObjectURL(blob);
            isBlob = true;
          }
          const html = `<div class="print-page"><img src="${imgSrc}" alt="${exactName}" /></div>`;
          await printHtmlViaHiddenIframe(html, exactName);
          if (isBlob) {
            setTimeout(() => URL.revokeObjectURL(imgSrc), 60000);
          }
        }
      } else {
        // শুধুমাত্র যখন কোনো ফাইল সংযুক্ত নেই (খালি টেক্সট নোটিশ), তখন প্রাতিষ্ঠানিক লেটারহেড ফরম্যাট প্রিন্ট করা
        printLetterheadNotice();
      }
    } catch (err) {
      console.error('Print trigger error:', err);
    } finally {
      setIsPrinting(false);
    }
  };

  const handleOpenNewTab = async () => {
    if (hasAttachment && currentAttachment) {
      const targetUrl =
        effectiveUrl || (await resolveChunkedUrl(currentAttachment.url));
      // Prioritize the actual original file name so tab and downloads never change filename
      let exactName = (currentAttachment.name || notice.fileName || '').trim();
      const extension = isCurrentPdf ? '.pdf' : '.jpg';
      if (!exactName || exactName === 'College_Notice.pdf' || exactName === 'Notice.pdf' || exactName === 'Notice.jpg') {
        exactName = `${displayTitle}${extension}`;
      } else if (isCurrentPdf && !exactName.toLowerCase().endsWith('.pdf')) {
        exactName = `${exactName}.pdf`;
      } else if (!isCurrentPdf && !/\.(jpe?g|png|webp|gif|svg|bmp)$/i.test(exactName)) {
        exactName = `${exactName}.jpg`;
      }
      openFileInNewTab(targetUrl, exactName, isCurrentPdf);
    } else {
      await downloadNoticePdf(notice, collegeName);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[92vh] border border-[#12432f]/20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ===================== ১. সুবিন্যস্ত মূল হেডার (Clean Main Header) ===================== */}
        <div className="bg-[#0e2a20] text-white px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-3 flex-none border-b border-white/10">
          {/* বাম পাশ: নোটিশ টাইটেল ও মেটাডাটা */}
          <div className="flex-1 min-w-0 pr-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#c89b3c] flex-none" />
              <h2
                className="text-sm sm:text-base font-bold text-white truncate leading-tight"
                title={displayTitle}
              >
                {displayTitle}
              </h2>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs text-emerald-200/90 mt-1 flex-wrap">
              <span className="inline-flex items-center gap-1 font-medium">
                <Calendar className="w-3 h-3 text-[#c89b3c]" />
                <span>{notice.date}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-medium">
                <Tag className="w-3 h-3 text-emerald-300" />
                <span>{notice.category}</span>
              </span>
              {notice.isImportant && (
                <span className="px-1.5 py-0.5 rounded bg-red-600 text-white font-bold text-[10px] tracking-wide">
                  জরুরি
                </span>
              )}
            </div>
          </div>

          {/* ডান পাশ: সুবিন্যস্ত অ্যাকশন বাটনসমূহ (ক্লিন ও কম্প্যাক্ট) */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-none">
            {/* নতুন ট্যাব বাটন */}
            <button
              type="button"
              onClick={handleOpenNewTab}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors border border-white/15 cursor-pointer shadow-2xs"
              title="নতুন ট্যাবে মূল ফাইল খুলুন"
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden xs:inline">নতুন ট্যাব</span>
            </button>

            {/* ডাউনলোড বাটন (প্রধান আকর্ষণ) */}
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-md bg-[#c89b3c] hover:bg-[#b8892b] text-[#0e2a20] font-bold text-xs transition-colors shadow-xs cursor-pointer"
              title="ফাইলটি সরাসরি ডাউনলোড করুন"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ডাউনলোড</span>
            </button>

            {/* প্রিন্ট বাটন (ক্লিন, সকল ডিভাইসে কার্যকর ও সরাসরি প্রিন্ট পপআপ ওপেনকারী) */}
            <button
              type="button"
              onClick={handlePrint}
              disabled={isPrinting}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors border border-white/15 cursor-pointer shadow-2xs disabled:opacity-50"
              title="ফাইলটি সরাসরি প্রিন্ট করুন"
            >
              {isPrinting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-300" />
              ) : (
                <Printer className="w-3.5 h-3.5 text-emerald-300" />
              )}
              <span className="hidden xs:inline">
                {isPrinting ? 'প্রস্তুত...' : 'প্রিন্ট'}
              </span>
            </button>

            {/* বন্ধ করুন বাটন */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md bg-white/10 hover:bg-red-600 text-white transition-colors cursor-pointer ml-0.5"
              title="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ===================== ২. একক সমন্বিত টুলবার (Single Unified Sub-bar) ===================== */}
        <div className="bg-[#f2f6f4] border-b border-[#cbd8d0] px-3 sm:px-4 py-2 flex items-center justify-between gap-2 flex-none flex-wrap">
          {/* বাম পাশ: ফাইল বা ট্যাব ইন্ডিকেটর */}
          <div className="flex items-center gap-2 overflow-x-auto py-0.5 max-w-full sm:max-w-[55%]">
            {attachments.length > 1 ? (
              <div className="flex items-center gap-1.5">
                {attachments.map((att, idx) => {
                  const isPdf = isPdfFile(att.name, att.type);
                  const isSelected = idx === activeAttachmentIndex;
                  return (
                    <button
                      key={att.id || idx}
                      type="button"
                      onClick={() => {
                        setActiveAttachmentIndex(idx);
                        setZoomLevel(100);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap border ${
                        isSelected
                          ? 'bg-[#12432f] text-white border-[#12432f] shadow-2xs'
                          : 'bg-white text-gray-700 border-gray-300 hover:bg-emerald-50'
                      }`}
                    >
                      {isPdf ? (
                        <FileText
                          className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-red-600'}`}
                        />
                      ) : (
                        <ImageIcon
                          className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-blue-600'}`}
                        />
                      )}
                      <span className="max-w-[110px] sm:max-w-[150px] truncate">
                        {att.name || `ফাইল ${idx + 1}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : hasAttachment && currentAttachment ? (
              <div className="flex items-center gap-1.5 text-xs text-gray-700 font-medium">
                {isCurrentPdf ? (
                  <FileText className="w-3.5 h-3.5 text-red-600 flex-none" />
                ) : (
                  <ImageIcon className="w-3.5 h-3.5 text-blue-600 flex-none" />
                )}
                <span className="font-bold text-gray-800 truncate max-w-[220px] sm:max-w-md">
                  {currentAttachment.name || (isCurrentPdf ? 'নোটিশ PDF' : 'নোটিশ ছবি')}
                </span>
                <span className="text-[11px] text-gray-400">•</span>
                <span className="text-[11px] text-emerald-800 font-semibold bg-emerald-100/70 px-1.5 py-0.2 rounded">
                  {isCurrentPdf ? 'PDF ডকুমেন্ট' : 'ছবি/স্ক্যান কপি'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-emerald-900 font-semibold">
                <FileCheck className="w-3.5 h-3.5 text-emerald-700" />
                <span>সান্তাহার সরকারি কলেজ নোটিশ বোর্ড</span>
              </div>
            )}
          </div>

          {/* ডান পাশ: সমন্বিত জুম কন্ট্রোল ও পৃষ্ঠা সংখ্যা (Unified Zoom Controls) */}
          {(isCurrentPdf || isCurrentImage) && (
            <div className="flex items-center gap-2 ml-auto">
              {isCurrentPdf && pdfPageCount > 0 && (
                <span className="text-[11px] font-semibold text-gray-600 bg-white border border-gray-300 px-2 py-0.5 rounded shadow-2xs">
                  মোট {pdfPageCount} পৃষ্ঠা
                </span>
              )}

              <div className="flex items-center bg-white border border-gray-300 rounded-md shadow-2xs text-xs text-gray-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(z - 20, 50))}
                  className="px-2 py-1 hover:bg-gray-100 text-gray-600 hover:text-gray-900 cursor-pointer transition-colors"
                  title="জুম আউট"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[42px] text-center font-mono text-[11px] font-semibold border-x border-gray-200 py-1 bg-gray-50/50">
                  {zoomLevel}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(z + 20, 220))}
                  className="px-2 py-1 hover:bg-gray-100 text-gray-600 hover:text-gray-900 cursor-pointer transition-colors"
                  title="জুম ইন"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(100)}
                  className="px-1.5 py-1 hover:bg-gray-100 text-gray-500 hover:text-gray-900 cursor-pointer border-l border-gray-200 transition-colors"
                  title="রিসেট"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ===================== ৩. মেইন ভিউয়ার এরিয়া (Clean Document Viewer Area) ===================== */}
        <div className="flex-1 bg-[#eaefeb] overflow-auto flex flex-col items-center justify-start p-3 sm:p-5 min-h-[380px]">
          {!hasAttachment ? (
            /* ফাইল সংযুক্ত না থাকলে প্রাতিষ্ঠানিক লেটারহেড ফরম্যাট */
            <div className="my-auto w-full max-w-2xl bg-white border border-gray-300 rounded-lg shadow-md p-6 sm:p-8 text-gray-800">
              <div className="text-center border-b border-gray-300 pb-4 mb-5">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto mb-2 shadow-xs">
                  <Building2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-[#12432f]">{collegeName}</h3>
                <p className="text-xs text-gray-500 mt-0.5">কলেজ প্রশাসন ও নোটিশ বোর্ড</p>
                <div className="flex items-center justify-between text-xs text-gray-600 mt-4 px-2">
                  <span>তারিখ: <strong>{notice.date}</strong></span>
                  <span>ক্যাটাগরি: <strong>{notice.category}</strong></span>
                </div>
              </div>

              <div className="mb-6">
                <h4 className="text-base sm:text-lg font-bold text-gray-900 mb-3 border-l-4 border-[#c89b3c] pl-3">
                  বিজ্ঞপ্তি: {displayTitle}
                </h4>
                {notice.content ? (
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {notice.content}
                  </p>
                ) : (
                  <p className="text-sm text-gray-600 leading-relaxed">
                    সান্তাহার সরকারি কলেজের উল্লেখিত বিজ্ঞপ্তিটি সংশ্লিষ্ট সকল শিক্ষার্থী, শিক্ষক ও কর্মচারীদের জ্ঞাতার্থে জারি করা হলো।
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#12432f] text-white text-xs font-bold hover:bg-[#0e2a20] transition-colors cursor-pointer shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF কপি ডাউনলোড</span>
                </button>
              </div>
            </div>
          ) : isResolvingAttachment ? (
            <div className="my-auto flex flex-col items-center justify-center gap-3 text-[#12432f]">
              <Loader2 className="w-8 h-8 animate-spin text-[#c89b3c]" />
              <p className="text-xs font-semibold">ক্লাউড থেকে মূল ডকুমেন্ট লোড হচ্ছে...</p>
            </div>
          ) : isCurrentPdf && hasAttachment && effectiveUrl ? (
            /* PDF ডকুমেন্ট ভিউয়ার (ক্লিন ও পরিষ্কার ক্যানভাস রেন্ডার) */
            <div className="w-full flex flex-col items-center" id="notice-pdf-canvas-container">
              <PdfCanvasViewer
                url={effectiveUrl}
                scale={(zoomLevel / 100) * 1.25}
                onPageCountChange={handlePageCountChange}
              />
            </div>
          ) : isCurrentImage && hasAttachment && effectiveUrl && !imageLoadError ? (
            /* স্ক্যান করা ফটো বা নোটিশের ছবি (JPG / PNG / WebP) */
            <div className="w-full flex flex-col items-center justify-center my-auto py-2">
              <div
                style={{
                  transform: `scale(${zoomLevel / 100})`,
                  transformOrigin: 'top center',
                }}
                className="transition-transform duration-150 max-w-full flex flex-col items-center"
              >
                <img
                  src={effectiveUrl}
                  alt={currentAttachment?.name || displayTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setImageLoadError(true)}
                  className="max-w-full max-h-[76vh] object-contain rounded-md shadow-xl border border-gray-300 bg-white"
                />
              </div>
            </div>
          ) : isUnresolvedChunk || imageLoadError ? (
            /* ক্লাউড ফাইল বা ছবি লোড হতে সমস্যা হলে পুনরায় চেষ্টা বা ডাউনলোড অপশন */
            <div className="my-auto w-full max-w-lg bg-white border border-gray-200 rounded-lg p-6 text-center shadow-md">
              <ImageIcon className="w-10 h-10 text-emerald-700 mx-auto mb-3" />
              <h4 className="text-base font-bold text-gray-800 mb-2">{displayTitle}</h4>
              <p className="text-xs text-gray-600 mb-4">
                {currentAttachment?.name || 'ছবিটি প্রদর্শন করতে পুনরায় লোড করুন অথবা ডাউনলোড করুন'}
              </p>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setImageLoadError(false);
                    setResolveAttempt((c) => c + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#12432f] text-[#12432f] hover:bg-emerald-50 text-xs font-bold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>পুনরায় লোড করুন</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#12432f] text-white text-xs font-bold hover:bg-[#0e2a20] transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>ডাউনলোড করুন</span>
                </button>
              </div>
            </div>
          ) : (
            /* বিকল্প সার্বিক নোটিশ প্রদর্শক */
            <div className="my-auto w-full max-w-lg bg-white border border-gray-200 rounded-lg p-6 text-center shadow-md">
              <FileText className="w-10 h-10 text-emerald-700 mx-auto mb-3" />
              <h4 className="text-base font-bold text-gray-800 mb-2">{displayTitle}</h4>
              <p className="text-xs text-gray-600 mb-4">
                {currentAttachment?.name || 'ফাইলটি দেখতে নিচের বাটনটি ব্যবহার করুন'}
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#12432f] text-white text-xs font-bold hover:bg-[#0e2a20] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>ফাইলটি ডাউনলোড করুন</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
