import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Link2,
  Unlink,
  Quote,
  Minus,
  Undo2,
  Redo2,
  Eraser,
  Image as ImageIcon,
  Palette,
  Highlighter,
  Maximize2,
  Minimize2,
  Eye,
  Edit3,
  MapPin,
  Info,
  Check,
  X,
  Type,
} from 'lucide-react';
import {
  formatNewsContentToHtml,
  sanitizeNewsHtml,
  getBengaliReadingStats,
  stripHtmlToPlainText,
} from '../utils/newsHtmlUtils';

interface NewsRichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const TEXT_COLORS = [
  { label: 'স্বাভাবিক কালো', value: '#242a26', swatchClass: 'bg-[#242a26]' },
  { label: 'গাঢ় সবুজ', value: '#12432f', swatchClass: 'bg-[#12432f]' },
  { label: 'ব্রেকিং লাল', value: '#dc2626', swatchClass: 'bg-[#dc2626]' },
  { label: 'নীল', value: '#1d4ed8', swatchClass: 'bg-[#1d4ed8]' },
  { label: 'সোনালী খয়েরি', value: '#9a6700', swatchClass: 'bg-[#9a6700]' },
  { label: 'ধূসর', value: '#5b6660', swatchClass: 'bg-[#5b6660]' },
];

const HIGHLIGHT_COLORS = [
  { label: 'হলুদ মার্কার', value: '#fef08a', swatchClass: 'bg-[#fef08a]' },
  { label: 'হালকা সবুজ', value: '#d1fae5', swatchClass: 'bg-[#d1fae5]' },
  { label: 'হালকা সোনালী', value: '#fef3c7', swatchClass: 'bg-[#fef3c7]' },
  { label: 'হালকা গোলাপি', value: '#ffe4e6', swatchClass: 'bg-[#ffe4e6]' },
  { label: 'হালকা আকাশী', value: '#e0f2fe', swatchClass: 'bg-[#e0f2fe]' },
];

export const NewsRichTextEditor: React.FC<NewsRichTextEditorProps> = ({
  value,
  onChange,
  placeholder = 'বিস্তারিত সংবাদ লিখুন... (উপ-শিরোনাম, বোল্ড, বুলেট বা ক্রমিক তালিকা, উদ্ধৃতি ও লিংক ব্যবহার করতে উপরের টুলবার ব্যবহার করুন)',
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string>('');
  const isComposingRef = useRef<boolean>(false);
  const savedRangeRef = useRef<Range | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showColorMenu, setShowColorMenu] = useState<boolean>(false);
  const [showHighlightMenu, setShowHighlightMenu] = useState<boolean>(false);
  const [showSizeMenu, setShowSizeMenu] = useState<boolean>(false);
  const [showLinkBox, setShowLinkBox] = useState<boolean>(false);
  const [linkUrl, setLinkUrl] = useState<string>('');
  const [linkText, setLinkText] = useState<string>('');

  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    unorderedList: false,
    orderedList: false,
    blockTag: 'p',
  });

  // Sync external value changes (initial load, switching edited news item, form reset)
  useEffect(() => {
    const el = editorRef.current;
    if (!el || mode !== 'write') return;

    if (value !== lastEmittedRef.current) {
      const initialHtml = formatNewsContentToHtml(value);
      el.innerHTML = initialHtml;
      lastEmittedRef.current = value;
    }
  }, [value, mode]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const rawHtml = el.innerHTML;
    const plain = stripHtmlToPlainText(rawHtml);
    const hasImgOrHr = /<(img|hr)\b/i.test(rawHtml);
    const nextVal = !plain && !hasImgOrHr ? '' : rawHtml;
    lastEmittedRef.current = nextVal;
    onChange(nextVal);
  }, [onChange]);

  const updateActiveFormats = useCallback(() => {
    try {
      const sel = window.getSelection();
      let blockTag = 'p';
      if (sel && sel.anchorNode && editorRef.current?.contains(sel.anchorNode)) {
        let curr: Node | null = sel.anchorNode;
        while (curr && curr !== editorRef.current) {
          if (curr.nodeType === Node.ELEMENT_NODE) {
            const tag = (curr as HTMLElement).tagName.toLowerCase();
            if (['h2', 'h3', 'h4', 'blockquote', 'p'].includes(tag)) {
              blockTag = tag;
              break;
            }
          }
          curr = curr.parentNode;
        }
      }

      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
        unorderedList: document.queryCommandState('insertUnorderedList'),
        orderedList: document.queryCommandState('insertOrderedList'),
        blockTag,
      });
    } catch {
      // Ignore browser command query errors
    }
  }, []);

  const saveSelectionRange = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelectionRange = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
    }
  };

  const closeAllMenus = () => {
    setShowColorMenu(false);
    setShowHighlightMenu(false);
    setShowSizeMenu(false);
  };

  const execCmd = (command: string, arg?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, arg);
    emitChange();
    updateActiveFormats();
  };

  const handleBlockChange = (tag: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand('formatBlock', false, tag.toUpperCase());
    emitChange();
    updateActiveFormats();
  };

  const applyCustomFontSize = (sizeClass: 'news-fs-sm' | 'news-fs-normal' | 'news-fs-lg' | 'news-fs-xl') => {
    closeAllMenus();
    restoreSelectionRange();
    const el = editorRef.current;
    if (!el) return;

    document.execCommand('fontSize', false, '7');
    const fontNodes = Array.from(el.querySelectorAll<HTMLElement>('font[size="7"]'));
    let firstSpan: HTMLElement | null = null;
    let lastSpan: HTMLElement | null = null;

    fontNodes.forEach((fontNode: HTMLElement) => {
      const span = document.createElement('span');
      if (sizeClass !== 'news-fs-normal') {
        span.className = sizeClass;
      }
      while (fontNode.firstChild) {
        span.appendChild(fontNode.firstChild);
      }
      fontNode.parentNode?.replaceChild(span, fontNode);
      if (!firstSpan) firstSpan = span;
      lastSpan = span;
    });

    if (firstSpan && lastSpan) {
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.setStartBefore(firstSpan);
        range.setEndAfter(lastSpan);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }

    emitChange();
  };

  const applyTextColor = (hex: string | null) => {
    closeAllMenus();
    restoreSelectionRange();
    if (!hex) {
      document.execCommand('foreColor', false, '#242a26');
    } else {
      document.execCommand('foreColor', false, hex);
    }
    emitChange();
  };

  const applyHighlightColor = (hex: string | null) => {
    closeAllMenus();
    restoreSelectionRange();
    if (!hex) {
      document.execCommand('hiliteColor', false, 'transparent');
    } else {
      if (!document.execCommand('hiliteColor', false, hex)) {
        document.execCommand('backColor', false, hex);
      }
    }
    emitChange();
  };

  const toggleBlockquote = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (activeFormats.blockTag === 'blockquote') {
      document.execCommand('formatBlock', false, 'P');
    } else {
      document.execCommand('formatBlock', false, 'BLOCKQUOTE');
    }
    emitChange();
    updateActiveFormats();
  };

  const openLinkPopover = () => {
    closeAllMenus();
    saveSelectionRange();
    const sel = window.getSelection();
    const selectedStr = sel ? sel.toString().trim() : '';
    setLinkText(selectedStr);
    setLinkUrl('');
    setShowLinkBox(true);
  };

  const handleInsertLink = () => {
    let cleanUrl = linkUrl.trim();
    if (!cleanUrl) {
      setShowLinkBox(false);
      return;
    }
    if (!/^(https?:\/\/|mailto:|tel:|#)/i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }

    restoreSelectionRange();
    const displayLabel = linkText.trim() || cleanUrl;
    const safeUrl = cleanUrl.replace(/"/g, '&quot;');
    const safeText = displayLabel
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    document.execCommand(
      'insertHTML',
      false,
      `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeText}</a>&nbsp;`
    );

    setShowLinkBox(false);
    setLinkUrl('');
    setLinkText('');
    emitChange();
  };

  const insertDateline = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(
      'insertHTML',
      false,
      `<strong>সান্তাহার (বগুড়া) প্রতিনিধি:</strong> `
    );
    emitChange();
  };

  const insertCalloutBox = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(
      'insertHTML',
      false,
      `<div class="news-callout-box"><strong>একনজরে:</strong> এখানে গুরুত্বপূর্ণ তথ্য বা মূল পয়েন্ট লিখুন...</div><p><br></p>`
    );
    emitChange();
  };

  const insertDivider = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand('insertHTML', false, `<hr /><p><br></p>`);
    emitChange();
  };

  const handleInlineImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result as string;
      if (!src) return;

      const img = new Image();
      img.onload = () => {
        const maxW = 1000;
        const maxH = 1000;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxW || h > maxH) {
          const s = Math.min(maxW / w, maxH / h);
          w = Math.max(1, Math.round(w * s));
          h = Math.max(1, Math.round(h * s));
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);

        restoreSelectionRange();
        document.execCommand(
          'insertHTML',
          false,
          `<figure class="news-inline-figure"><img src="${compressed}" alt="সংবাদের ছবি" /><figcaption>ছবির ক্যাপশন লিখুন</figcaption></figure><p><br></p>`
        );
        emitChange();
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const htmlData = e.clipboardData.getData('text/html');
    const textData = e.clipboardData.getData('text/plain');

    if (htmlData) {
      e.preventDefault();
      const cleaned = sanitizeNewsHtml(htmlData);
      document.execCommand('insertHTML', false, cleaned);
      emitChange();
    } else if (textData) {
      e.preventDefault();
      const escaped = textData
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r\n/g, '\n')
        .replace(/\n{2,}/g, '</p><p>')
        .replace(/\n/g, '<br />');
      document.execCommand('insertHTML', false, `<p>${escaped}</p>`);
      emitChange();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openLinkPopover();
    }
  };

  const stats = getBengaliReadingStats(value);
  const isEmpty = stats.wordCount === 0 && !/<(img|hr)\b/i.test(value || '');

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-white flex flex-col'
          : 'border border-[#dcd4c0] rounded-sm bg-white shadow-2xs overflow-visible flex flex-col'
      }
    >
      {/* Top Mode & Editor Header Strip */}
      <div className="bg-[#12432f] text-white px-3 py-2 flex flex-wrap items-center justify-between gap-2 rounded-t-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={`px-3 py-1 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'write'
                ? 'bg-[#c89b3c] text-white shadow-2xs'
                : 'text-emerald-100 hover:bg-white/10'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>লেখা ও ফরমেটিং</span>
          </button>
          <button
            type="button"
            onClick={() => {
              closeAllMenus();
              setShowLinkBox(false);
              setMode('preview');
            }}
            className={`px-3 py-1 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'preview'
                ? 'bg-[#c89b3c] text-white shadow-2xs'
                : 'text-emerald-100 hover:bg-white/10'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>নিউজ প্রিভিউ</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-emerald-100/90 hidden sm:inline">
            {stats.wordsBn} · {stats.readingTimeBn}
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="px-2.5 py-1 rounded text-xs font-semibold bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 cursor-pointer transition-colors"
            title={isFullscreen ? 'স্বাভাবিক আকারে ফিরে যান' : 'ফুলস্ক্রিন এডিটর ওপেন করুন'}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>ছোট করুন</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>বড় স্ক্রিন</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Formatting Toolbar (Visible in Write Mode) */}
      {mode === 'write' && (
        <div className="bg-[#faf7f0] border-b border-[#dcd4c0] p-2 flex flex-wrap items-center gap-1 relative z-20">
          {/* Undo / Redo */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('undo')}
            className="p-1.5 rounded text-gray-700 hover:bg-emerald-100 hover:text-[#12432f] cursor-pointer"
            title="পূর্বাবস্থায় (Undo)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('redo')}
            className="p-1.5 rounded text-gray-700 hover:bg-emerald-100 hover:text-[#12432f] cursor-pointer"
            title="পুনরায় (Redo)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <span className="w-[1px] h-5 bg-[#dcd4c0] mx-0.5" />

          {/* Heading / Paragraph Selector */}
          <select
            value={
              ['h2', 'h3', 'h4'].includes(activeFormats.blockTag)
                ? activeFormats.blockTag
                : 'p'
            }
            onChange={(e) => handleBlockChange(e.target.value)}
            className="px-2 py-1 text-xs font-bold bg-white border border-[#dcd4c0] rounded text-[#12432f] cursor-pointer focus:outline-emerald-800"
            title="অনুচ্ছেদ বা উপ-শিরোনাম নির্বাচন করুন"
          >
            <option value="p">সাধারণ অনুচ্ছেদ</option>
            <option value="h2">বড় উপ-শিরোনাম (H2)</option>
            <option value="h3">মাঝারি শিরোনাম (H3)</option>
            <option value="h4">ছোট শিরোনাম (H4)</option>
          </select>

          {/* Font Size Dropdown */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelectionRange();
              }}
              onClick={() => {
                const next = !showSizeMenu;
                closeAllMenus();
                setShowSizeMenu(next);
              }}
              className="px-2 py-1 text-xs font-bold bg-white border border-[#dcd4c0] rounded text-gray-800 hover:bg-emerald-50 flex items-center gap-1 cursor-pointer"
              title="নির্বাচিত লেখার আকার ছোট বা বড় করুন"
            >
              <Type className="w-3.5 h-3.5 text-[#12432f]" />
              <span>সাইজ</span>
            </button>

            {showSizeMenu && (
              <div className="absolute left-0 top-full mt-1 w-36 bg-white border border-[#dcd4c0] rounded shadow-lg py-1 z-30">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyCustomFontSize('news-fs-sm')}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-emerald-50 text-gray-700 cursor-pointer"
                >
                  ছোট লেখা (Small)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyCustomFontSize('news-fs-normal')}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-emerald-50 text-gray-800 font-medium cursor-pointer"
                >
                  স্বাভাবিক (Normal)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyCustomFontSize('news-fs-lg')}
                  className="w-full text-left px-3 py-1.5 text-base hover:bg-emerald-50 text-[#12432f] font-semibold cursor-pointer"
                >
                  বড় লেখা (Large)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyCustomFontSize('news-fs-xl')}
                  className="w-full text-left px-3 py-1.5 text-lg hover:bg-emerald-50 text-[#12432f] font-bold cursor-pointer"
                >
                  অনেক বড় (XL)
                </button>
              </div>
            )}
          </div>

          <span className="w-[1px] h-5 bg-[#dcd4c0] mx-0.5" />

          {/* Bold, Italic, Underline, Strikethrough */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('bold')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${
              activeFormats.bold
                ? 'bg-[#12432f] text-white'
                : 'text-gray-800 hover:bg-emerald-100'
            }`}
            title="বোল্ড / মোটা লেখা (Ctrl+B)"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('italic')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${
              activeFormats.italic
                ? 'bg-[#12432f] text-white'
                : 'text-gray-800 hover:bg-emerald-100'
            }`}
            title="ইটালিক / বাঁকা লেখা (Ctrl+I)"
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('underline')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${
              activeFormats.underline
                ? 'bg-[#12432f] text-white'
                : 'text-gray-800 hover:bg-emerald-100'
            }`}
            title="আন্ডারলাইন / নিচে দাগ (Ctrl+U)"
          >
            <Underline className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('strikeThrough')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${
              activeFormats.strikeThrough
                ? 'bg-[#12432f] text-white'
                : 'text-gray-800 hover:bg-emerald-100'
            }`}
            title="মাঝখানে কাটা (Strikethrough)"
          >
            <Strikethrough className="w-4 h-4" />
          </button>

          {/* Text Color & Highlight */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelectionRange();
              }}
              onClick={() => {
                const next = !showColorMenu;
                closeAllMenus();
                setShowColorMenu(next);
              }}
              className="p-1.5 rounded text-gray-800 hover:bg-emerald-100 cursor-pointer flex items-center"
              title="লেখার রঙ পরিবর্তন করুন"
            >
              <Palette className="w-4 h-4 text-[#12432f]" />
            </button>
            {showColorMenu && (
              <div className="absolute left-0 top-full mt-1 w-44 bg-white border border-[#dcd4c0] rounded shadow-lg p-2 z-30 space-y-1">
                <div className="text-[11px] font-bold text-gray-500 px-1">লেখার রঙ:</div>
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyTextColor(c.value)}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded text-xs text-gray-800 hover:bg-emerald-50 cursor-pointer"
                  >
                    <span className={`w-3.5 h-3.5 rounded-full border border-gray-300 ${c.swatchClass}`} />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelectionRange();
              }}
              onClick={() => {
                const next = !showHighlightMenu;
                closeAllMenus();
                setShowHighlightMenu(next);
              }}
              className="p-1.5 rounded text-gray-800 hover:bg-emerald-100 cursor-pointer flex items-center"
              title="লেখা মার্কার হাইলাইট করুন"
            >
              <Highlighter className="w-4 h-4 text-[#b8892b]" />
            </button>
            {showHighlightMenu && (
              <div className="absolute left-0 top-full mt-1 w-44 bg-white border border-[#dcd4c0] rounded shadow-lg p-2 z-30 space-y-1">
                <div className="text-[11px] font-bold text-gray-500 px-1">হাইলাইট মার্কার:</div>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyHighlightColor(c.value)}
                    className="w-full flex items-center gap-2 px-2 py-1 rounded text-xs text-gray-800 hover:bg-emerald-50 cursor-pointer"
                  >
                    <span className={`w-3.5 h-3.5 rounded border border-gray-300 ${c.swatchClass}`} />
                    <span>{c.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyHighlightColor(null)}
                  className="w-full text-left px-2 py-1 rounded text-xs text-red-600 hover:bg-red-50 font-semibold cursor-pointer border-t border-gray-100 mt-1"
                >
                  হাইলাইট সরান
                </button>
              </div>
            )}
          </div>

          <span className="w-[1px] h-5 bg-[#dcd4c0] mx-0.5" />

          {/* Lists: Bullet & Ordered */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('insertUnorderedList')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${
              activeFormats.unorderedList
                ? 'bg-[#12432f] text-white'
                : 'text-gray-800 hover:bg-emerald-100'
            }`}
            title="বুলেট তালিকা (Bullet List)"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('insertOrderedList')}
            className={`p-1.5 rounded cursor-pointer transition-colors ${
              activeFormats.orderedList
                ? 'bg-[#12432f] text-white'
                : 'text-gray-800 hover:bg-emerald-100'
            }`}
            title="ক্রমিক নম্বর তালিকা ১, ২, ৩ (Ordered List)"
          >
            <ListOrdered className="w-4 h-4" />
          </button>

          <span className="w-[1px] h-5 bg-[#dcd4c0] mx-0.5" />

          {/* Text Alignment */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('justifyLeft')}
            className="p-1.5 rounded text-gray-800 hover:bg-emerald-100 cursor-pointer"
            title="বামে সাজান (Align Left)"
          >
            <AlignLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('justifyCenter')}
            className="p-1.5 rounded text-gray-800 hover:bg-emerald-100 cursor-pointer"
            title="মাঝখানে সাজান (Align Center)"
          >
            <AlignCenter className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('justifyRight')}
            className="p-1.5 rounded text-gray-800 hover:bg-emerald-100 cursor-pointer"
            title="ডানে সাজান (Align Right)"
          >
            <AlignRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('justifyFull')}
            className="p-1.5 rounded text-gray-800 hover:bg-emerald-100 cursor-pointer"
            title="পত্রিকার কলামের মতো দুই পাশ সমান (Justify)"
          >
            <AlignJustify className="w-4 h-4" />
          </button>

          <span className="w-[1px] h-5 bg-[#dcd4c0] mx-0.5" />

          {/* Link & Unlink */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={openLinkPopover}
            className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              showLinkBox
                ? 'bg-[#12432f] text-white'
                : 'bg-white border border-[#dcd4c0] text-[#12432f] hover:bg-emerald-50'
            }`}
            title="ওয়েব লিংক যুক্ত করুন (Ctrl+K)"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>লিংক</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('unlink')}
            className="p-1.5 rounded text-gray-700 hover:bg-red-50 hover:text-red-700 cursor-pointer"
            title="লিংক সরান (Unlink)"
          >
            <Unlink className="w-4 h-4" />
          </button>

          {/* Editorial Newsroom Blocks */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleBlockquote}
            className={`px-2 py-1 rounded text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              activeFormats.blockTag === 'blockquote'
                ? 'bg-[#12432f] text-white'
                : 'bg-white border border-[#dcd4c0] text-gray-800 hover:bg-emerald-50'
            }`}
            title="বক্তব্য বা উদ্ধৃতি বক্স (Blockquote)"
          >
            <Quote className="w-3.5 h-3.5 text-[#c89b3c]" />
            <span>উদ্ধৃতি</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={insertCalloutBox}
            className="px-2 py-1 rounded text-xs font-bold bg-white border border-[#dcd4c0] text-gray-800 hover:bg-emerald-50 flex items-center gap-1 cursor-pointer"
            title="একনজরে / বিশেষ তথ্য হাইলাইট বক্স যুক্ত করুন"
          >
            <Info className="w-3.5 h-3.5 text-emerald-700" />
            <span>তথ্য বক্স</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={insertDateline}
            className="px-2 py-1 rounded text-xs font-bold bg-white border border-[#dcd4c0] text-gray-800 hover:bg-emerald-50 flex items-center gap-1 cursor-pointer"
            title="সংবাদের শুরুতে স্থান ও প্রতিনিধির নাম যুক্ত করুন"
          >
            <MapPin className="w-3.5 h-3.5 text-[#c89b3c]" />
            <span>ডেটলাইন</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelectionRange();
            }}
            onClick={() => inlineImageInputRef.current?.click()}
            className="px-2 py-1 rounded text-xs font-bold bg-white border border-[#dcd4c0] text-gray-800 hover:bg-emerald-50 flex items-center gap-1 cursor-pointer"
            title="সংবাদের ভেতরে অতিরিক্ত ছবি ও ক্যাপশন যুক্ত করুন"
          >
            <ImageIcon className="w-3.5 h-3.5 text-emerald-800" />
            <span>ভেতরে ছবি</span>
          </button>
          <input
            ref={inlineImageInputRef}
            type="file"
            accept="image/*"
            onChange={handleInlineImageSelect}
            className="hidden"
          />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={insertDivider}
            className="p-1.5 rounded text-gray-700 hover:bg-emerald-100 cursor-pointer"
            title="অনুচ্ছেদ বিভাজক রেখা যুক্ত করুন"
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCmd('removeFormat')}
            className="p-1.5 rounded text-gray-700 hover:bg-red-50 hover:text-red-700 cursor-pointer"
            title="নির্বাচিত লেখার ফরমেটিং পরিষ্কার করুন"
          >
            <Eraser className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Inline Link Insertion Bar */}
      {mode === 'write' && showLinkBox && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-3 py-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            placeholder="লিঙ্কের প্রদর্শিত লেখা (উদা: বিস্তারিত দেখুন)"
            className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#dcd4c0] rounded focus:outline-emerald-800"
          />
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleInsertLink();
              }
            }}
            placeholder="ওয়েব ঠিকানা (https://...)"
            className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#dcd4c0] rounded font-mono focus:outline-emerald-800"
            autoFocus
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleInsertLink}
              className="px-3 py-1.5 bg-[#12432f] text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer hover:bg-[#1a5d42]"
            >
              <Check className="w-3.5 h-3.5" />
              <span>যুক্ত করুন</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLinkBox(false)}
              className="p-1.5 bg-white border border-gray-300 text-gray-600 rounded hover:bg-gray-100 cursor-pointer"
              title="বাতিল"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Editable Newsroom Surface OR Live Preview */}
      {mode === 'write' ? (
        <div
          onClick={closeAllMenus}
          className={`relative flex-1 bg-white ${
            isFullscreen ? 'overflow-y-auto p-6 sm:p-10' : ''
          }`}
        >
          {isEmpty && (
            <div className="pointer-events-none absolute top-4 left-4 right-4 text-sm text-gray-400 select-none leading-relaxed">
              {placeholder}
            </div>
          )}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={() => {
              if (!isComposingRef.current) {
                emitChange();
              }
            }}
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={() => {
              isComposingRef.current = false;
              emitChange();
            }}
            onKeyUp={updateActiveFormats}
            onMouseUp={updateActiveFormats}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            className={`news-rich-content w-full focus:outline-hidden p-4 ${
              isFullscreen
                ? 'max-w-4xl mx-auto min-h-[70vh] border border-[#dcd4c0] rounded-sm p-6 sm:p-8 shadow-xs'
                : 'min-h-[260px] max-h-[520px] overflow-y-auto'
            }`}
          />
        </div>
      ) : (
        <div
          className={`p-5 sm:p-8 bg-[#fcfbf8] flex-1 overflow-y-auto ${
            isFullscreen ? 'max-w-4xl mx-auto w-full my-4 border border-[#dcd4c0] rounded' : 'min-h-[260px] max-h-[520px]'
          }`}
        >
          {isEmpty ? (
            <p className="text-sm text-gray-400 italic text-center py-10">
              এখনও কোনো বিবরণ লেখা হয়নি।
            </p>
          ) : (
            <div
              className="news-rich-content"
              dangerouslySetInnerHTML={{ __html: formatNewsContentToHtml(value) }}
            />
          )}
        </div>
      )}

      {/* Bottom Status Bar */}
      <div className="bg-[#faf7f0] border-t border-[#dcd4c0] px-3 py-1.5 flex items-center justify-between text-[11px] text-gray-600 rounded-b-xs">
        <span>
          শর্টকাট: <strong>Ctrl+B</strong> বোল্ড · <strong>Ctrl+I</strong> ইটালিক ·{' '}
          <strong>Ctrl+U</strong> আন্ডারলাইন · <strong>Ctrl+K</strong> লিংক
        </span>
        <span className="font-semibold text-[#12432f]">
          {stats.wordsBn} · {stats.readingTimeBn}
        </span>
      </div>
    </div>
  );
};
