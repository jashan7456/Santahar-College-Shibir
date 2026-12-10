import React, { useState, useEffect } from 'react';
import { NewsItem } from '../types';
import {
  ArrowLeft,
  Calendar,
  User,
  Share2,
  Check,
  Newspaper,
  Copy,
  ExternalLink,
  MessageCircle,
  Home,
  Clock,
  Tag,
  X,
  ZoomIn,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { sortItemsByDate } from '../utils/dateUtils';
import {
  formatNewsContentToHtml,
  stripHtmlToPlainText,
  getBengaliReadingStats,
} from '../utils/newsHtmlUtils';

interface NewsPageProps {
  newsItems: NewsItem[];
  onNavigate: (page: string) => void;
  initialSelectedNews?: NewsItem | null;
  onSelectNews?: (news: NewsItem | null) => void;
}

export const NewsPage: React.FC<NewsPageProps> = ({
  newsItems,
  onNavigate,
  initialSelectedNews,
  onSelectNews,
}) => {
  const { t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState('সকল');
  const [activeNews, setActiveNews] = useState<NewsItem | null>(
    initialSelectedNews || null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [readerSize, setReaderSize] = useState<'sm' | 'md' | 'lg'>('md');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Keep in sync with initialSelectedNews if parent updates it (including back navigation)
  useEffect(() => {
    setActiveNews(initialSelectedNews || null);
    setIsLightboxOpen(false);
    if (initialSelectedNews) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [initialSelectedNews]);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightboxOpen]);

  const categories = ['সকল', 'সাংগঠনিক', 'সংবর্ধনা', 'শিক্ষা ও মেধা', 'সমাজসেবা'];

  const sortedNews = sortItemsByDate<NewsItem>(newsItems || []);

  const filteredNews = sortedNews.filter((item) => {
    return selectedCategory === 'সকল' || item.category.includes(selectedCategory);
  });

  const getNewsShortLink = (newsId: string) => {
    const encoded = encodeURIComponent(newsId);
    if (typeof window !== 'undefined') {
      const isCustomDomain = window.location.hostname.includes('sgcshibir.bond');
      if (isCustomDomain) {
        return `https://sgcshibir.bond/news?news=${encoded}`;
      }
      return `${window.location.origin}/news?news=${encoded}`;
    }
    return `https://sgcshibir.bond/news?news=${encoded}`;
  };

  const copyShortLink = (item: NewsItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const shortLink = getNewsShortLink(item.id);

    const performCopy = () => {
      setCopiedId(item.id);
      showToast('সংবাদের শর্ট লিংক সফলভাবে কপি হয়েছে!');
      setTimeout(() => setCopiedId(null), 3000);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shortLink).then(performCopy).catch(() => {
        fallbackCopyText(shortLink);
        performCopy();
      });
    } else {
      fallbackCopyText(shortLink);
      performCopy();
    }
  };

  const fallbackCopyText = (text: string) => {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    } catch (err) {
      console.warn('Fallback copy failed', err);
    }
  };

  const handleOpenNews = (item: NewsItem) => {
    setActiveNews(item);
    if (onSelectNews) {
      onSelectNews(item);
    } else {
      window.history.pushState(null, '', `/news?news=${encodeURIComponent(item.id)}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToList = () => {
    setActiveNews(null);
    if (onSelectNews) {
      onSelectNews(null);
    } else {
      window.history.pushState(null, '', '/news');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // =========================================================================
  // VIEW 1: DEDICATED FULL NEWS ARTICLE PAGE (একক সংবাদের পূর্ণাঙ্গ পাতা)
  // =========================================================================
  if (activeNews) {
    const shortLink = getNewsShortLink(activeNews.id);
    const relatedNews = sortedNews.filter((n) => n.id !== activeNews.id).slice(0, 3);
    const shareMessage = `[সান্তাহার সরকারি কলেজ ছাত্রশিবির]\n${activeNews.title}\n\nবিস্তারিত পড়ুন:\n${shortLink}`;

    return (
      <div className="py-8 sm:py-12 bg-[#faf7f0] min-h-screen">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-[#12432f] text-white px-5 py-3 rounded-md shadow-2xl flex items-center gap-2 border border-[#c89b3c] animate-fade-in font-medium text-sm">
            <Check className="w-5 h-5 text-[#c89b3c]" />
            <span>{toastMessage}</span>
          </div>
        )}

        <div className="wrap max-w-4xl mx-auto">
          {/* Top Breadcrumb & Navigation Bar */}
          <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-[#dcd4c0]">
            <button
              onClick={handleBackToList}
              className="inline-flex items-center gap-2 text-sm sm:text-base text-emerald-800 hover:text-emerald-950 font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>সকল সংবাদে ফিরে যান</span>
            </button>

            <button
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-gray-600 hover:text-emerald-900 font-semibold transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>হোম পেজ</span>
            </button>
          </div>

          {/* Main Article Container */}
          <article className="bg-white border border-[#dcd4c0] rounded-sm p-6 sm:p-10 shadow-xs">
            {/* Meta Header & Newsroom Reader Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-gray-100">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 text-xs sm:text-sm text-gray-600 font-semibold">
                <span className="bg-[#12432f] text-white px-3 py-1 rounded-xs text-xs font-bold tracking-wide">
                  {activeNews.category}
                </span>
                <span className="flex items-center gap-1 text-[#8a6519]">
                  <Calendar className="w-4 h-4" />
                  <span>{activeNews.date}</span>
                </span>
                {activeNews.author && (
                  <span className="flex items-center gap-1 text-gray-600">
                    <User className="w-4 h-4 text-emerald-800" />
                    <span>প্রতিবেদক: {activeNews.author}</span>
                  </span>
                )}
                <span className="flex items-center gap-1 text-gray-500">
                  <Clock className="w-3.5 h-3.5 text-[#c89b3c]" />
                  <span>{getBengaliReadingStats(activeNews.content).readingTimeBn}</span>
                </span>
              </div>

              {/* Reader Font Size Controls (অ- / অ / অ+) */}
              <div className="flex items-center gap-1 bg-[#faf7f0] border border-[#dcd4c0] rounded px-1.5 py-0.5">
                <span className="text-[11px] text-gray-500 font-semibold px-1">লেখার আকার:</span>
                <button
                  type="button"
                  onClick={() => setReaderSize('sm')}
                  className={`px-2 py-0.5 rounded text-xs font-bold cursor-pointer transition-colors ${
                    readerSize === 'sm'
                      ? 'bg-[#12432f] text-white'
                      : 'text-gray-700 hover:bg-emerald-50'
                  }`}
                  title="ছোট আকার"
                >
                  অ-
                </button>
                <button
                  type="button"
                  onClick={() => setReaderSize('md')}
                  className={`px-2 py-0.5 rounded text-xs font-bold cursor-pointer transition-colors ${
                    readerSize === 'md'
                      ? 'bg-[#12432f] text-white'
                      : 'text-gray-700 hover:bg-emerald-50'
                  }`}
                  title="স্বাভাবিক আকার"
                >
                  অ
                </button>
                <button
                  type="button"
                  onClick={() => setReaderSize('lg')}
                  className={`px-2 py-0.5 rounded text-xs font-bold cursor-pointer transition-colors ${
                    readerSize === 'lg'
                      ? 'bg-[#12432f] text-white'
                      : 'text-gray-700 hover:bg-emerald-50'
                  }`}
                  title="বড় আকার"
                >
                  অ+
                </button>
              </div>
            </div>

            {/* Article Headline */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#12432f] leading-snug tracking-tight mb-5">
              {activeNews.title}
            </h1>

            {/* Featured Image (সংবাদ ওপেন করলে সম্পূর্ণ মূল ছবি প্রদর্শন) */}
            {activeNews.imageUrl || activeNews.croppedImageUrl ? (
              <div className="my-6 rounded-xs overflow-hidden border border-[#dcd4c0] bg-[#f4f6f4] shadow-2xs">
                <div
                  onClick={() => setIsLightboxOpen(true)}
                  className="w-full bg-[#f4f6f4] flex items-center justify-center relative group cursor-zoom-in"
                  title="সম্পূর্ণ ছবি বড় করে দেখতে ক্লিক করুন"
                >
                  <img
                    src={activeNews.imageUrl || activeNews.croppedImageUrl}
                    alt={activeNews.title}
                    className="w-full h-auto max-h-[85vh] object-contain mx-auto block"
                  />
                  <span className="absolute bottom-3 right-3 bg-black/65 text-white text-[11px] font-semibold px-2.5 py-1 rounded flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>বড় করে দেখুন</span>
                  </span>
                </div>
                <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 text-[12px] text-gray-500 flex items-center justify-between">
                  <span>ছবি: {activeNews.author || 'সান্তাহার সরকারি কলেজ শাখা মিডিয়া'}</span>
                  <span className="text-[#12432f] font-semibold">সান্তাহার সরকারি কলেজ শাখা</span>
                </div>
              </div>
            ) : null}

            {/* Full-Screen Photo Lightbox */}
            {isLightboxOpen && (activeNews.imageUrl || activeNews.croppedImageUrl) && (
              <div
                onClick={() => setIsLightboxOpen(false)}
                className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 cursor-zoom-out"
              >
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(false)}
                  className="fixed top-4 right-4 z-50 bg-white/15 hover:bg-white/25 text-white p-2 rounded-full transition-colors cursor-pointer"
                  title="বন্ধ করুন"
                >
                  <X className="w-6 h-6" />
                </button>
                <img
                  src={activeNews.imageUrl || activeNews.croppedImageUrl}
                  alt={activeNews.title}
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-full max-h-[92vh] w-auto h-auto object-contain rounded-xs shadow-2xl cursor-default"
                />
              </div>
            )}

            {/* Article Excerpt (সারসংক্ষেপ) */}
            {activeNews.excerpt && (
              <div className="my-5 p-4 sm:p-5 bg-[#faf7f0] border border-[#dcd4c0] rounded-xs text-emerald-950 font-bold text-base sm:text-lg leading-relaxed">
                {activeNews.excerpt}
              </div>
            )}

            {/* Full Formatted Rich Body Text */}
            <div
              className={`py-4 news-rich-content news-reader-${readerSize}`}
              dangerouslySetInnerHTML={{
                __html: formatNewsContentToHtml(activeNews.content),
              }}
            />

            {/* ========================================================= */}
            {/* Short Link & Share Card (শর্ট লিংক শেয়ার ব্যবস্থা) */}
            {/* ========================================================= */}
            <div className="mt-8 pt-6 border-t border-[#dcd4c0]">
              <div className="bg-[#f7f9f7] border border-emerald-200 rounded-md p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-[#12432f] flex items-center gap-2">
                    <Share2 className="w-5 h-5 text-[#c89b3c]" />
                    <span>এই সংবাদের শর্ট লিংক ও শেয়ার</span>
                  </h3>
                  <span className="text-xs text-gray-500">
                    সহজে যেকোনো মাধ্যমে এক ক্লিকে শেয়ার করুন
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      readOnly
                      value={shortLink}
                      onClick={(e) => (e.target as HTMLInputElement).select()}
                      className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-white border border-[#dcd4c0] rounded-md font-mono text-gray-700 select-all focus:outline-hidden"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => copyShortLink(activeNews)}
                    className="btn btn-gold text-xs sm:text-sm font-bold py-2.5 px-5 flex items-center justify-center gap-2 cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    {copiedId === activeNews.id ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-950" />
                        <span>শর্ট লিংক কপি হয়েছে!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>শর্ট লিংক কপি করুন</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Social Share Buttons */}
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-xs text-gray-500 font-semibold mr-1">দ্রুত শেয়ার:</span>
                  <a
                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366] text-white rounded text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>

                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shortLink)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1877F2] text-white rounded text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>Facebook</span>
                  </a>

                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(shortLink)}&text=${encodeURIComponent(activeNews.title)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0088cc] text-white rounded text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    <span>Telegram</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Back Button */}
            <div className="mt-6 flex justify-between items-center">
              <button
                type="button"
                onClick={handleBackToList}
                className="btn btn-outline text-xs sm:text-sm py-2 px-4 flex items-center gap-1.5 font-bold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>সকল সংবাদ দেখুন</span>
              </button>
            </div>
          </article>

          {/* Related / More News Section */}
          {relatedNews.length > 0 && (
            <div className="mt-10">
              <h3 className="text-xl font-bold text-[#12432f] mb-4 pb-2 border-b border-[#dcd4c0]">
                আরও সংবাদ ও প্রেস বিজ্ঞপ্তি
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {relatedNews.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleOpenNews(item)}
                    className="bg-white border border-[#dcd4c0] rounded-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow cursor-pointer group"
                  >
                    <div className="aspect-video bg-[#0e2a20] relative overflow-hidden flex items-center justify-center">
                      {item.croppedImageUrl || item.imageUrl ? (
                        <>
                          <img
                            src={item.croppedImageUrl || item.imageUrl}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-50 pointer-events-none"
                          />
                          <img
                            src={item.croppedImageUrl || item.imageUrl}
                            alt={item.title}
                            className="relative z-10 w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                          />
                        </>
                      ) : (
                        <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                          <Newspaper className="w-8 h-8 text-emerald-800 opacity-40" />
                        </div>
                      )}
                      <span className="absolute top-2 left-2 z-20 bg-[#c89b3c] text-white text-[11px] font-bold px-2 py-0.5 rounded-xs">
                        {item.category}
                      </span>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] text-gray-500 block mb-1">📅 {item.date}</span>
                        <h4 className="font-bold text-sm text-[#12432f] line-clamp-2 mb-1">
                          {item.title}
                        </h4>
                      </div>
                      <span className="text-xs font-bold text-emerald-800 mt-2 block">
                        পড়ুন »
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: ALL NEWS LIST DIRECTORY (সকল সংবাদের তালিকা ও ক্যাটাগরি ফিল্টার)
  // =========================================================================
  return (
    <div className="py-10">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#12432f] text-white px-5 py-3 rounded-md shadow-2xl flex items-center gap-2 border border-[#c89b3c] animate-fade-in font-medium text-sm">
          <Check className="w-5 h-5 text-[#c89b3c]" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="wrap">
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 text-sm sm:text-base text-emerald-800 font-bold hover:text-emerald-950 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('back_to_home', 'হোমে ফিরে যান')}</span>
          </button>
        </div>

        <div className="section-head">
          <div>
            <h1 className="section-title text-2xl sm:text-3xl lg:text-4xl font-bold">
              {t('news_page_title', 'সংবাদ ও সাংগঠনিক কার্যক্রম')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {t('news_page_sub', 'সান্তাহার সরকারি কলেজ শাখার সর্বশেষ প্রেস বিজ্ঞপ্তি, অনুষ্ঠান ও শিক্ষামূলক আয়োজন')}
            </p>
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex items-center gap-2 flex-wrap mb-8 pb-3 border-b border-[#dcd4c0]">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4.5 py-2 text-sm sm:text-base font-bold rounded-sm transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#12432f] text-white shadow-2xs'
                  : 'bg-white border border-[#dcd4c0] text-[#12432f] hover:bg-emerald-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* News Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {filteredNews.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#dcd4c0] rounded-sm overflow-hidden flex flex-col hover:shadow-md transition-shadow cursor-pointer group"
              onClick={() => handleOpenNews(item)}
            >
              <div className="aspect-video bg-gradient-to-br from-[#12432f] to-[#0c2a1f] flex items-center justify-center text-amber-200 relative overflow-hidden">
                {item.croppedImageUrl || item.imageUrl ? (
                  <>
                    <img
                      src={item.croppedImageUrl || item.imageUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-50 pointer-events-none"
                    />
                    <img
                      src={item.croppedImageUrl || item.imageUrl}
                      alt={item.title}
                      className="relative z-10 w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </>
                ) : (
                  <div className="text-center p-4">
                    <Newspaper className="w-12 h-12 mx-auto mb-2 opacity-60" />
                    <span className="text-xs sm:text-sm uppercase tracking-wider text-emerald-200 font-bold">
                      {item.category}
                    </span>
                  </div>
                )}
                <span className="absolute top-3 left-3 z-20 bg-[#c89b3c] text-white text-xs sm:text-sm font-bold px-3 py-1 rounded-xs shadow-xs">
                  {item.category}
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs sm:text-sm text-[#8a6519] font-bold mb-2.5">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-4 h-4" /> {item.date}
                    </span>
                    {item.author && (
                      <span className="flex items-center gap-1.5 text-gray-600">
                        <User className="w-4 h-4" /> {item.author}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-[#12432f] mb-2 leading-snug line-clamp-2 group-hover:text-emerald-800 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm sm:text-base text-gray-600 leading-relaxed line-clamp-3 mb-4">
                    {item.excerpt || stripHtmlToPlainText(item.content)}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#dcd4c0] flex items-center justify-between text-sm sm:text-base font-bold text-[#12432f]">
                  <span className="text-emerald-800 group-hover:underline">
                    {t('read_full_news', 'সম্পূর্ণ সংবাদ পড়ুন »')}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => copyShortLink(item, e)}
                    className="p-2 rounded text-gray-500 hover:text-emerald-800 hover:bg-emerald-50 cursor-pointer flex items-center gap-1 text-xs"
                    title="সংবাদের শর্ট লিংক কপি করুন"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-4 h-4 text-green-600" />
                        <span className="text-green-700 font-bold text-[11px]">কপি হয়েছে!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-4 h-4" />
                        <span className="text-gray-500 text-[11px]">শর্ট লিংক</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
