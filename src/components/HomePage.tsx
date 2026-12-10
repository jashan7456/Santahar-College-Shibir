import React, { useState, useEffect } from 'react';
import { SiteData, CollegeNotice, NewsItem } from '../types';
import {
  FileText,
  Calendar,
  Users,
  Award,
  BookOpen,
  ArrowRight,
  Download,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Share2,
  Check,
  Loader2,
  Building2,
  MapPin,
  Sparkles,
  Target,
  GraduationCap,
  Newspaper,
  Compass,
  Globe,
  User,
  Quote,
  Camera,
  ArrowUpRight,
} from 'lucide-react';
import { NoticePdfModal } from './NoticePdfModal';
import { downloadNoticePdf } from '../utils/pdfDownloader';
import { useLanguage } from '../i18n/LanguageContext';
import { sortItemsByDate } from '../utils/dateUtils';
import { formatNoticeDisplayTitle } from '../utils/fileBlobHelper';

interface HomePageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
  onSelectNotice?: (notice: CollegeNotice) => void;
  onSelectNews?: (news: NewsItem) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  data,
  onNavigate,
  onSelectNotice,
  onSelectNews,
}) => {
  const { t } = useLanguage();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [activeCampusTab, setActiveCampusTab] = useState('intro');
  const [viewingPdfNotice, setViewingPdfNotice] = useState<CollegeNotice | null>(null);
  const [downloadingNoticeId, setDownloadingNoticeId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [leaderImgError, setLeaderImgError] = useState(false);

  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX - touchEndX;
    if (Math.abs(diff) > 35) {
      if (diff > 0) {
        changeSlide(1);
      } else {
        changeSlide(-1);
      }
    }
    setTouchStartX(null);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  const slides = data.heroSlides || [];

  // Hero slider auto-advance
  useEffect(() => {
    if (slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [slides.length]);

  const changeSlide = (dir: number) => {
    if (slides.length === 0) return;
    setCurrentSlide((prev) => (prev + dir + slides.length) % slides.length);
  };

  const goSlide = (idx: number) => {
    setCurrentSlide(idx);
  };

  // Find active campus tab content
  const activeTabContent =
    data.campusTabs.find((t) => t.tabKey === activeCampusTab) ||
    data.campusTabs[0];

  // Notices sorted by date descending (latest date first, oldest date at the bottom)
  const sortedNotices = sortItemsByDate<CollegeNotice>(data.collegeNotices || []);
  const sortedNews = sortItemsByDate<NewsItem>(data.newsItems || []);

  // Real PDF Download
  const handleDownloadNoticePdf = async (notice: CollegeNotice) => {
    try {
      setDownloadingNoticeId(notice.id);
      showToast('PDF প্রস্তুত ও ডাউনলোড হচ্ছে...');
      await downloadNoticePdf(
        notice,
        'সান্তাহার সরকারি কলেজ',
        data.generalSettings.collegeOfficialNoticeSource
      );
      showToast('PDF ডাউনলোড সম্পন্ন হয়েছে!');
    } catch (err) {
      console.error('PDF download error:', err);
      showToast('PDF ডাউনলোড হতে সমস্যা হয়েছে, ভিউয়ার থেকে দেখুন।');
    } finally {
      setDownloadingNoticeId(null);
    }
  };

  // Share notice
  const handleShareNotice = (notice: CollegeNotice) => {
    const shareText = `[সান্তাহার সরকারি কলেজ নোটিশ]\n${notice.title}\nতারিখ: ${notice.date}\nবিস্তারিত দেখুন: https://sgcshibir.bond/`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      showToast('নোটিশ লিংক কপি করা হয়েছে!');
    }
  };

  // Ensure active slide index stays in bounds if slides are added/removed
  useEffect(() => {
    if (slides.length > 0 && currentSlide >= slides.length) {
      setCurrentSlide(0);
    }
  }, [slides.length, currentSlide]);

  const handleBannerClick = (targetLink?: string) => {
    if (!targetLink || targetLink === 'none') return;
    if (/^https?:\/\//i.test(targetLink)) {
      return;
    }
    onNavigate(targetLink);
  };

  return (
    <div>
      {/* ===================== ফেসবুক কভার সাইজ হিরো ব্যানার স্লাইডার (820 × 312) ===================== */}
      {slides.length > 0 && (
        <section
          id="home"
          className="hero-banner-section bg-[#f1ece0]/60 border-b border-[#dcd4c0] select-none"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="max-w-[1180px] mx-auto sm:px-5 sm:py-4">
            <div className="relative w-full aspect-[820/312] overflow-hidden bg-[#0c2a1f] sm:rounded-sm sm:border sm:border-[#dcd4c0] shadow-xs group">
              <div
                className="flex h-full w-full transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${currentSlide * 100}%)` }}
              >
                {slides.map((slide, idx) => {
                  const bannerSrc = slide.imageUrl || '';
                  const altLabel =
                    slide.altText ||
                    slide.title ||
                    'ব্যানার';
                  const target = slide.targetLink;
                  const isExternal = Boolean(target && /^https?:\/\//i.test(target));
                  const isInternal = Boolean(target && target !== 'none' && !isExternal);

                  const imgElement = bannerSrc ? (
                    <img
                      src={bannerSrc}
                      alt={altLabel}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#0c2a1f]" />
                  );

                  return (
                    <div
                      key={slide.id || idx}
                      className="w-full h-full flex-none relative overflow-hidden"
                    >
                      {isExternal ? (
                        <a
                          href={target}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block w-full h-full cursor-pointer"
                          aria-label={altLabel}
                        >
                          {imgElement}
                        </a>
                      ) : isInternal ? (
                        <button
                          type="button"
                          onClick={() => handleBannerClick(target)}
                          className="block w-full h-full p-0 border-0 bg-transparent cursor-pointer"
                          aria-label={altLabel}
                        >
                          {imgElement}
                        </button>
                      ) : (
                        imgElement
                      )}
                    </div>
                  );
                })}
              </div>

              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => changeSlide(-1)}
                    aria-label="পূর্ববর্তী ব্যানার"
                    className="hero-banner-arrow left-2 sm:left-3.5"
                  >
                    <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeSlide(1)}
                    aria-label="পরবর্তী ব্যানার"
                    className="hero-banner-arrow right-2 sm:right-3.5"
                  >
                    <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                  </button>

                  <div className="hero-dots" aria-label="ব্যানার স্লাইডার সূচক">
                    {slides.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`ব্যানার ${idx + 1}`}
                        className={idx === currentSlide ? 'active' : ''}
                        onClick={() => goSlide(idx)}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ===================== কলেজ নোটিশ সেকশন ===================== */}
      <section id="college-notice" style={{ padding: '30px 0 10px' }}>
        <div className="wrap">
          <div className="section-head" style={{ marginBottom: 16 }}>
            <div>
              <h2 className="section-title text-xl sm:text-2xl font-bold text-[#12432f]">
                {t('collegeNoticeSectionTitle', 'কলেজ নোটিশ')}
              </h2>
              <p className="section-sub text-xs sm:text-sm text-gray-600 mt-0.5" style={{ marginBottom: 4 }}>
                {t('collegeNoticeSectionSub', 'সান্তাহার সরকারি কলেজের সাম্প্রতিক নোটিশসমূহ')}
              </p>
            </div>
            <button
              onClick={() => onNavigate('college-notice')}
              className="text-xs sm:text-sm font-semibold text-[#12432f] hover:text-[#b8892b] flex items-center gap-1 py-1.5 px-3 rounded-full sm:rounded-md border border-[#12432f]/20 sm:border-[#12432f] bg-white sm:bg-transparent shadow-2xs sm:shadow-none transition-colors"
            >
              <span>{t('allNoticeArchiveBtn', 'সকল নোটিশ')}</span>
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          <div className="college-notice-box border border-[#dcd4c0] rounded-xs bg-white overflow-hidden shadow-xs">
            {(!data.collegeNotices || data.collegeNotices.length === 0) ? (
              <div className="text-center py-12 px-4">
                <FileText className="w-12 h-12 mx-auto mb-3 text-emerald-800 opacity-40" />
                <p className="text-base sm:text-lg font-semibold text-gray-800">
                  বর্তমানে কোনো নোটিশ নেই
                </p>
                <p className="text-sm sm:text-base text-gray-500 mt-1">
                  নতুন নোটিশ বা বিজ্ঞপ্তি প্রকাশিত হলে এখানে দেখতে পাবেন।
                </p>
              </div>
            ) : (
              <>
                {/* মোবাইল কার্ড ভিউ: কোনো বাটন ছাড়া সুপার ক্লিন নোটিশ লিস্ট (শিরোনামে ক্লিক করলেই নোটিশ ওপেন হবে) */}
                <div className="block sm:hidden divide-y divide-gray-100">
                  {sortedNotices.slice(0, 5).map((notice) => (
                    <div
                      key={notice.id}
                      onClick={() => setViewingPdfNotice(notice)}
                      className="p-3.5 bg-white hover:bg-[#faf9f5] active:bg-[#f3f0e8] transition-colors cursor-pointer"
                    >
                      {/* ১. মেটা রো: ক্যাটাগরি, জরুরি ট্যাগ ও তারিখ */}
                      <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-[#065f46] border border-emerald-200/70 text-[11px] font-semibold">
                            {notice.category}
                          </span>
                          {notice.isImportant && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200 text-[10.5px] font-bold">
                              {t('urgent', 'জরুরি')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-gray-500 text-[11.5px] font-medium flex-none">
                          <Calendar className="w-3.5 h-3.5 text-gray-400" />
                          <span>{notice.date}</span>
                        </div>
                      </div>

                      {/* ২. বিজ্ঞপ্তির সম্পূর্ণ শিরোনাম */}
                      <div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewingPdfNotice(notice);
                          }}
                          className="text-left font-bold text-[#12432f] hover:text-[#b8892b] active:text-[#b8892b] text-[15px] leading-snug transition-colors cursor-pointer block w-full"
                        >
                          {formatNoticeDisplayTitle(notice.title)}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* ট্যাবলেট ও ডেক্সটপ টেবিল ভিউ */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full border-collapse min-w-[620px]">
                    <thead>
                      <tr className="bg-[#0e2a20] text-white">
                        <th className="py-3.5 px-4 sm:px-6 text-left text-sm sm:text-base font-bold tracking-wide w-[20%] sm:w-[18%]">
                          {t('date', 'তারিখ')}
                        </th>
                        <th className="py-3.5 px-3 sm:px-5 text-left text-sm sm:text-base font-bold tracking-wide w-[18%] sm:w-[15%]">
                          {t('category', 'ক্যাটাগরি')}
                        </th>
                        <th className="py-3.5 px-3 sm:px-6 text-left text-sm sm:text-base font-bold tracking-wide w-[48%] sm:w-[52%]">
                          {t('noticeHeadline', 'বিজ্ঞপ্তির শিরোনাম')}
                        </th>
                        <th className="py-3.5 px-4 sm:px-6 text-right text-sm sm:text-base font-bold tracking-wide w-[14%] sm:w-[15%]">
                          {t('action', 'অ্যাকশন')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5ded0]">
                      {sortedNotices.slice(0, 5).map((notice) => (
                        <tr
                          key={notice.id}
                          className="hover:bg-[#fcfbf7] transition-colors"
                        >
                          {/* তারিখ কলাম */}
                          <td className="py-3.5 px-4 sm:px-6 align-middle">
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-[#cdd8d2] bg-[#f0f5f2] text-gray-800 text-xs sm:text-sm font-medium whitespace-nowrap shadow-2xs">
                              <Calendar className="w-3.5 h-3.5 text-emerald-800 flex-none" />
                              <span>{notice.date}</span>
                            </div>
                          </td>

                          {/* ক্যাটাগরি কলাম */}
                          <td className="py-3.5 px-3 sm:px-5 align-middle">
                            <span className="inline-block px-3 py-1 rounded-md bg-[#d1fae5] text-[#065f46] text-xs sm:text-sm font-semibold whitespace-nowrap">
                              {notice.category}
                            </span>
                          </td>

                          {/* বিজ্ঞপ্তির শিরোনাম কলাম */}
                          <td className="py-3.5 px-3 sm:px-6 align-middle">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setViewingPdfNotice(notice)}
                                  className="text-left font-bold text-[#12432f] hover:text-[#b8892b] text-[15px] sm:text-[16.5px] leading-snug transition-colors cursor-pointer"
                                  title="বিজ্ঞপ্তিটি PDF ফরম্যাটে দেখুন"
                                >
                                  {formatNoticeDisplayTitle(notice.title)}
                                </button>
                                {notice.isImportant && (
                                  <span className="px-2 py-0.5 rounded bg-[#fee2e2] text-[#dc2626] border border-red-200 text-xs font-bold flex-none whitespace-nowrap">
                                    {t('urgent', 'জরুরি')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* অ্যাকশন কলাম (দেখুন, ডাউনলোড, শেয়ার) */}
                          <td className="py-3.5 px-4 sm:px-6 align-middle text-right">
                            <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                              {/* দেখুন বাটন */}
                              <button
                                type="button"
                                onClick={() => setViewingPdfNotice(notice)}
                                className="px-3 py-1 rounded border border-gray-300 text-xs sm:text-sm text-gray-700 bg-white hover:bg-gray-100 hover:border-gray-400 font-medium transition-colors shadow-2xs cursor-pointer"
                                title="PDF ভিউয়ার ওপেন করুন"
                              >
                                {t('view', 'দেখুন')}
                              </button>

                              {/* ডাউনলোড বাটন */}
                              <button
                                type="button"
                                onClick={() => handleDownloadNoticePdf(notice)}
                                disabled={downloadingNoticeId === notice.id}
                                className="p-1.5 text-gray-600 hover:text-emerald-800 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                                title={t('download', 'সরাসরি PDF ডাউনলোড করুন')}
                              >
                                {downloadingNoticeId === notice.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                                ) : (
                                  <Download className="w-4 h-4" />
                                )}
                              </button>

                              {/* শেয়ার বাটন */}
                              <button
                                type="button"
                                onClick={() => handleShareNotice(notice)}
                                className="p-1.5 text-gray-600 hover:text-emerald-800 hover:bg-gray-100 rounded transition-colors cursor-pointer"
                                title={t('share', 'নোটিশ লিংক কপি করুন')}
                              >
                                <Share2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* নোটিশ বোর্ড ফুটার */}
            <div className="px-4 py-3 bg-[#faf7f0] border-t border-[#dcd4c0] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs sm:text-sm text-gray-700">
              <div className="text-center sm:text-left text-xs sm:text-sm text-gray-600 font-medium order-2 sm:order-1">
                {t('noticeDisclaimer', 'সান্তাহার সরকারি কলেজ প্রশাসন কর্তৃক প্রকাশিত নোটিশসমূহ সরাসরি ছাত্রশিবির তথ্য শাখায় সংগ্রহ ও হালনাগাদ করা হয়।')}
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto order-1 sm:order-2">
                <button
                  type="button"
                  onClick={() => onNavigate('college-notice')}
                  className="inline-flex items-center gap-1 text-emerald-800 hover:text-[#b8892b] font-bold text-xs sm:text-sm cursor-pointer"
                >
                  <span>{t('oldNoticesBtn', 'পুরাতন নোটিশ দেখুন')}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <span className="text-gray-400 font-mono text-[11px] sm:text-xs">
                  {data.generalSettings.collegeOfficialNoticeSource || 'source: college notice board'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== কুইক লিংকস ===================== */}
      <div className="wrap quicklinks my-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            onClick={() => onNavigate('supporter-form')}
            className="flex items-center justify-between p-4.5 bg-white border border-[#dcd4c0] border-l-4 border-l-[#c89b3c] hover:border-l-[#12432f] rounded-xs text-left cursor-pointer hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-[#12432f] flex items-center justify-center flex-none group-hover:bg-[#12432f] group-hover:text-white transition-colors">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <span className="block font-bold text-[15.5px] sm:text-[17px] text-[#12432f] group-hover:text-emerald-900">
                  {t('quick_supporter', 'সমর্থক ফরম')}
                </span>
                <span className="text-[13px] sm:text-sm text-gray-600 block mt-0.5">
                  {t('quick_supporter_sub', 'অনলাইনে আবেদন করুন')}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#12432f] group-hover:translate-x-0.5 transition-transform" />
          </button>

          <button
            onClick={() => onNavigate('news')}
            className="flex items-center justify-between p-4.5 bg-white border border-[#dcd4c0] border-l-4 border-l-[#c89b3c] hover:border-l-[#12432f] rounded-xs text-left cursor-pointer hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-[#12432f] flex items-center justify-center flex-none group-hover:bg-[#12432f] group-hover:text-white transition-colors">
                <Newspaper className="w-5 h-5" />
              </div>
              <div>
                <span className="block font-bold text-[15.5px] sm:text-[17px] text-[#12432f] group-hover:text-emerald-900">
                  {t('quick_news', 'সংবাদ ও কার্যক্রম')}
                </span>
                <span className="text-[13px] sm:text-sm text-gray-600 block mt-0.5">
                  {t('quick_news_sub', 'শাখার সর্বশেষ তথ্য')}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#12432f] group-hover:translate-x-0.5 transition-transform" />
          </button>

          <button
            onClick={() => onNavigate('leadership')}
            className="flex items-center justify-between p-4.5 bg-white border border-[#dcd4c0] border-l-4 border-l-[#c89b3c] hover:border-l-[#12432f] rounded-xs text-left cursor-pointer hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-[#12432f] flex items-center justify-center flex-none group-hover:bg-[#12432f] group-hover:text-white transition-colors">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="block font-bold text-[15.5px] sm:text-[17px] text-[#12432f] group-hover:text-emerald-900">
                  {t('quick_leadership', 'সাংগঠনিক কাঠামো')}
                </span>
                <span className="text-[13px] sm:text-sm text-gray-600 block mt-0.5">
                  {t('quick_leadership_sub', 'নেতৃত্ব ও শাখা কমিটি')}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#12432f] group-hover:translate-x-0.5 transition-transform" />
          </button>

          <button
            onClick={() => onNavigate('scholarship')}
            className="flex items-center justify-between p-4.5 bg-white border border-[#dcd4c0] border-l-4 border-l-[#c89b3c] hover:border-l-[#12432f] rounded-xs text-left cursor-pointer hover:shadow-md transition-all group"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-emerald-50 text-[#12432f] flex items-center justify-center flex-none group-hover:bg-[#12432f] group-hover:text-white transition-colors">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <span className="block font-bold text-[15.5px] sm:text-[17px] text-[#12432f] group-hover:text-emerald-900">
                  {t('quick_scholarship', 'শিক্ষাবৃত্তি আবেদন')}
                </span>
                <span className="text-[13px] sm:text-sm text-gray-600 block mt-0.5">
                  {t('quick_scholarship_sub', 'আর্থিক সহায়তা প্রকল্প')}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#12432f] group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>

      {/* ===================== সংক্ষিপ্ত পরিচিতি সেকশন ===================== */}
      <section id="about" className="py-10 bg-transparent">
        <div className="wrap">
          {/* সেকশন হেডার */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8 border-b border-[#dcd4c0] pb-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#12432f] tracking-tight">
                {t('about_section_title', 'সংক্ষিপ্ত পরিচিতি')}
              </h2>
            </div>
            <button
              onClick={() => onNavigate('about')}
              className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-emerald-800 hover:text-[#c89b3c] transition-colors group cursor-pointer self-start sm:self-auto"
            >
              <span>{t('view_history_archive', 'বিস্তারিত ইতিহাস ও আর্কাইভ দেখুন')}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>

          {/* পরিচিতি গ্রিড লেআউট */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
            {/* বাম কলাম: প্রাতিষ্ঠানিক মনোগ্রাম ও তথ্য কার্ড */}
            <div className="lg:col-span-4 bg-white border border-[#dcd4c0] border-t-4 border-t-[#12432f] rounded-sm p-6 sm:p-7 shadow-xs flex flex-col justify-between text-center relative">
              <div>
                {/* মনোগ্রাম লোগো */}
                <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-4 p-3 bg-[#faf7f0] rounded-full border-2 border-[#c89b3c]/40 flex items-center justify-center shadow-xs transition-transform hover:scale-105">
                  <img
                    src="/images/shibir.svg"
                    alt="বাংলাদেশ ইসলামী ছাত্রশিবির লোগো"
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>

                <h3 className="text-lg sm:text-xl font-bold text-[#12432f] mb-1">
                  {t('orgName', data.generalSettings.orgNameBn)}
                </h3>
                <p className="text-sm sm:text-base font-bold text-[#c89b3c] mb-4">
                  {t('orgBranch', data.generalSettings.orgBranchBn)}
                </p>

                {/* মূল মেটাডাটা ও বৈশিষ্ট্যসমূহ */}
                <div className="bg-[#faf7f0] border border-[#dcd4c0] rounded p-4 text-left space-y-3 mb-4 text-xs sm:text-sm">
                  <div className="flex items-center gap-2 text-gray-700">
                    <Calendar className="w-4 h-4 text-[#c89b3c] flex-none" />
                    <span>
                      <strong className="text-gray-900">{t('established_label', 'প্রতিষ্ঠাকাল:')}</strong>{' '}
                      {data.generalSettings.establishedText || '৬ ফেব্রুয়ারি ১৯৭৭'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-700">
                    <Building2 className="w-4 h-4 text-[#c89b3c] flex-none" />
                    <span>
                      <strong className="text-gray-900">{t('campus_label', 'ক্যাম্পাস:')}</strong> সান্তাহার সরকারি কলেজ (স্থাপিত: ১৯৬৭)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-700">
                    <MapPin className="w-4 h-4 text-[#c89b3c] flex-none" />
                    <span>
                      <strong className="text-gray-900">{t('location_label', 'অবস্থান:')}</strong> {t('contact_address_val', 'আদমদীঘি, বগুড়া')}
                    </span>
                  </div>
                </div>
              </div>

              {/* মূলনীতি ব্যানার */}
              <div className="pt-3 border-t border-[#dcd4c0]/80">
                <span className="text-xs sm:text-sm font-bold text-emerald-950 bg-emerald-50/80 px-3 py-1.5 rounded border border-emerald-200 block">
                  {t('motto_banner', 'আল্লাহ আমাদের রব • কুরআন আমাদের সংবিধান')}
                </span>
              </div>
            </div>

            {/* ডান কলাম: পরিচিতি বিবরণ, বৈশিষ্ট্য ও অ্যাকশন বাটনসমূহ */}
            <div className="lg:col-span-8 bg-white border border-[#dcd4c0] rounded-sm p-6 sm:p-8 shadow-xs flex flex-col justify-between space-y-6">
              <div>
                {/* বিবরণ শিরোনাম */}
                <div className="mb-4">
                  <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] leading-snug">
                    {data.aboutText.heading}
                  </h3>
                </div>

                {/* অনুচ্ছেদসমূহ */}
                <div className="space-y-3.5 text-gray-700 text-[15.5px] sm:text-base leading-relaxed">
                  <p>{data.aboutText.paragraph1}</p>
                  <p>{data.aboutText.paragraph2}</p>
                </div>

                {/* ৩টি মূল লক্ষ্য ও কার্যক্রম হাইলাইটস */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-5">
                  <div className="p-3.5 bg-[#faf7f0] border border-[#dcd4c0] rounded text-left transition-colors hover:border-[#12432f]/40">
                    <div className="w-8 h-8 rounded bg-emerald-100 text-emerald-800 flex items-center justify-center mb-2 shadow-2xs">
                      <BookOpen className="w-4 h-4 text-emerald-800" />
                    </div>
                    <h4 className="text-sm sm:text-base font-bold text-[#12432f] mb-1">
                      {t('moral_education', 'নৈতিক শিক্ষা')}
                    </h4>
                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                      {t('moral_education_desc', 'কুরআন-সুন্নাহর আলো ও চরিত্র গঠনের নিরবচ্ছিন্ন প্রয়াস।')}
                    </p>
                  </div>

                  <div className="p-3.5 bg-[#faf7f0] border border-[#dcd4c0] rounded text-left transition-colors hover:border-[#12432f]/40">
                    <div className="w-8 h-8 rounded bg-amber-100 text-amber-900 flex items-center justify-center mb-2 shadow-2xs">
                      <Award className="w-4 h-4 text-[#c89b3c]" />
                    </div>
                    <h4 className="text-sm sm:text-base font-bold text-[#12432f] mb-1">
                      {t('merit_dev', 'মেধা ও বিকাশ')}
                    </h4>
                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                      {t('merit_dev_desc', 'একাডেমিক উৎকর্ষ, মেধা অন্বেষণ ও ক্যারিয়ার গঠন সহায়তা।')}
                    </p>
                  </div>

                  <div className="p-3.5 bg-[#faf7f0] border border-[#dcd4c0] rounded text-left transition-colors hover:border-[#12432f]/40">
                    <div className="w-8 h-8 rounded bg-emerald-100 text-emerald-800 flex items-center justify-center mb-2 shadow-2xs">
                      <Users className="w-4 h-4 text-emerald-800" />
                    </div>
                    <h4 className="text-sm sm:text-base font-bold text-[#12432f] mb-1">
                      {t('student_welfare', 'ছাত্রকল্যাণ')}
                    </h4>
                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                      {t('student_welfare_desc', 'ভর্তি তথ্য সহায়তা, শিক্ষাবৃত্তি ও শিক্ষার্থীদের সেবা।')}
                    </p>
                  </div>
                </div>
              </div>

              {/* অ্যাকশন বাটনসমূহ */}
              <div className="pt-5 border-t border-[#dcd4c0] flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="px-5 py-2.5 bg-[#12432f] hover:bg-[#1a5d42] text-white text-sm sm:text-base font-bold rounded-xs flex items-center gap-2 shadow-xs hover:shadow-md transition-all cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{t('read_history_btn', 'বিস্তারিত ইতিহাস পড়ুন')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('leadership')}
                  className="px-4.5 py-2.5 bg-white border border-[#12432f] text-[#12432f] hover:bg-[#12432f] hover:text-white text-sm sm:text-base font-bold rounded-xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>{t('leadership_btn', 'সাংগঠনিক কাঠামো')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('mission')}
                  className="px-4.5 py-2.5 bg-white border border-[#c89b3c] text-[#8a6519] hover:bg-[#c89b3c] hover:text-white text-sm sm:text-base font-bold rounded-xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Target className="w-4 h-4" />
                  <span>{t('program_5_btn', '৫ দফা কর্মসূচি')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== লক্ষ্য ও ৫ দফা কর্মসূচি ===================== */}
      <section id="mission" className="py-10 bg-[#f5f1e8]/50">
        <div className="wrap">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            {/* বাম কলাম: ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য */}
            <div className="lg:col-span-5 flex flex-col h-full">
              {/* হেডিং কার্ডের বাইরে */}
              <div className="flex items-end justify-between gap-3 mb-4 border-b border-[#dcd4c0] pb-3">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#12432f] tracking-tight">
                  {data.missionSection.title || 'ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য'}
                </h2>
              </div>

              {/* কার্ড কন্টেন্ট */}
              <div className="bg-white border border-[#dcd4c0] border-t-4 border-t-[#12432f] rounded-sm p-6 sm:p-7 shadow-xs flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[15.5px] sm:text-base font-medium text-gray-800 leading-relaxed mb-5">
                    {data.missionSection.description}
                  </p>

                  {/* মূল অঙ্গীকার বক্স */}
                  <div className="p-4 bg-[#faf7f0] border-l-4 border-l-[#c89b3c] rounded-xs text-xs sm:text-sm text-gray-700 leading-relaxed">
                    <div className="font-bold text-[#12432f] flex items-center gap-1.5 mb-1.5 text-sm sm:text-base">
                      <Sparkles className="w-4 h-4 text-[#c89b3c]" />
                      <span>{t('core_pledge_title', 'আমাদের মূল অঙ্গীকার:')}</span>
                    </div>
                    <div>
                      {t('core_pledge_desc', 'ক্যাম্পাসের প্রতিটি শিক্ষার্থীর মাঝে নৈতিক মূল্যবোধ জাগ্রত করে চরিত্রবান, সৎ ও যোগ্য নাগরিক হিসেবে গড়ে তোলা।')}
                    </div>
                  </div>
                </div>

                <div className="pt-5 mt-4 border-t border-[#dcd4c0]">
                  <button
                    type="button"
                    onClick={() => onNavigate('mission')}
                    className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-emerald-800 hover:text-[#c89b3c] transition-colors group cursor-pointer"
                  >
                    <span>{t('view_mission_details', 'লক্ষ্য ও রূপরেখার বিস্তারিত পড়ুন')}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </div>

            {/* ডান কলাম: ৫ দফা কর্মসূচি */}
            <div className="lg:col-span-7 flex flex-col h-full">
              {/* হেডিং কার্ডের বাইরে */}
              <div className="flex items-end justify-between gap-3 mb-4 border-b border-[#dcd4c0] pb-3">
                <h2 className="text-2xl sm:text-3xl font-bold text-[#12432f] tracking-tight">
                  {t('program_5_title', '৫ দফা কর্মসূচি')}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('mission')}
                  className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-emerald-800 hover:text-[#c89b3c] transition-colors group cursor-pointer self-start sm:self-auto"
                >
                  <span>{t('view_program_details', 'বিস্তারিত দেখুন')}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>

              {/* কার্ড কন্টেন্ট */}
              <div className="bg-white border border-[#dcd4c0] border-t-4 border-t-[#c89b3c] rounded-sm p-6 sm:p-7 shadow-xs flex-1 flex flex-col justify-between">
                <div>
                  {/* ৫টি দফা সূচি - প্রতিটিতে সুনির্দিষ্ট আইকন ও ক্রমিক */}
                  <div className="space-y-2.5">
                    {(data.missionSection?.programs || []).map((prog, idx) => {
                      const bengaliNumbers = ['০১', '০২', '০৩', '০৪', '০৫'];
                      const numBadge = bengaliNumbers[idx] || '০১';

                      const progName = prog.name;
                      const progDesc = prog.summary;

                      const getIconComponent = () => {
                        switch (prog.iconType) {
                          case 'dawah':
                            return <Compass className="w-4 h-4 text-[#c89b3c]" />;
                          case 'organization':
                            return <Users className="w-4 h-4 text-[#12432f]" />;
                          case 'training':
                            return <GraduationCap className="w-4 h-4 text-[#c89b3c]" />;
                          case 'education':
                            return <BookOpen className="w-4 h-4 text-[#12432f]" />;
                          case 'revolution':
                            return <Globe className="w-4 h-4 text-[#c89b3c]" />;
                          default:
                            if (idx === 0) return <Compass className="w-4 h-4 text-[#c89b3c]" />;
                            if (idx === 1) return <Users className="w-4 h-4 text-[#12432f]" />;
                            if (idx === 2) return <GraduationCap className="w-4 h-4 text-[#c89b3c]" />;
                            if (idx === 3) return <BookOpen className="w-4 h-4 text-[#12432f]" />;
                            return <Globe className="w-4 h-4 text-[#c89b3c]" />;
                        }
                      };

                      return (
                        <button
                          key={prog.id}
                          type="button"
                          onClick={() => onNavigate('mission')}
                          className="w-full flex items-center justify-between p-3 sm:p-3.5 bg-[#faf7f0] hover:bg-emerald-50/80 border border-[#dcd4c0] hover:border-emerald-700/40 rounded-xs text-left transition-all group cursor-pointer shadow-2xs hover:shadow-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-100 text-emerald-900 font-bold text-xs sm:text-sm flex items-center justify-center flex-none group-hover:bg-[#12432f] group-hover:text-white transition-colors">
                              {numBadge || `0${idx + 1}`}
                            </span>
                            <div className="w-8 h-8 rounded-xs bg-white border border-[#dcd4c0] flex items-center justify-center flex-none shadow-2xs group-hover:border-emerald-700/40">
                              {getIconComponent()}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-sm sm:text-base text-[#12432f] group-hover:text-emerald-950 block truncate">
                                {progName}
                              </span>
                              {progDesc && (
                                <span className="text-xs sm:text-sm text-gray-500 block truncate">
                                  {progDesc}
                                </span>
                              )}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-[#12432f] group-hover:translate-x-0.5 transition-transform flex-none ml-2" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 mt-3 border-t border-[#dcd4c0]">
                  <button
                    type="button"
                    onClick={() => onNavigate('mission')}
                    className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-emerald-800 hover:text-[#c89b3c] transition-colors group cursor-pointer"
                  >
                    <span>{t('view_program_details', '৫ দফা কর্মসূচির বিস্তারিত বিবরণ দেখুন')}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== শাখা সভাপতির বাণী ===================== */}
      <section className="py-6 sm:py-8">
        <div className="wrap">
          <div className="bg-white border border-[#dcd4c0] border-l-4 sm:border-l-[6px] border-l-[#12432f] rounded-sm p-6 sm:p-8 shadow-xs relative overflow-hidden">
            {/* ডেকোরেটিভ ব্যাকগ্রাউন্ড কোট আইকন */}
            <Quote className="w-28 h-28 text-emerald-950/5 absolute right-4 bottom-2 pointer-events-none hidden sm:block" />

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center relative z-10">
              {/* বাম কলাম: গোল ফটো ফ্রেম */}
              <div className="md:col-span-4 lg:col-span-3 flex justify-center">
                <div className="relative p-1 rounded-full bg-gradient-to-tr from-[#c89b3c] via-[#ecd599] to-[#12432f] shadow-sm">
                  <div className="w-32 h-32 sm:w-36 sm:h-36 md:w-40 md:h-40 rounded-full overflow-hidden bg-[#fbf9f4] border-2 border-white flex items-center justify-center">
                    {!leaderImgError && data.presidentInfo.photoUrl && !data.presidentInfo.photoUrl.includes('placeholder') ? (
                      <img
                        src={data.presidentInfo.photoUrl}
                        alt={data.presidentInfo.name}
                        className="w-full h-full object-cover rounded-full"
                        onError={() => setLeaderImgError(true)}
                      />
                    ) : (
                      <div className="w-full h-full bg-[#12432f] flex flex-col items-center justify-center text-[#c89b3c]">
                        <User className="w-16 h-16 sm:w-20 sm:h-20 text-[#c89b3c]" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* ডান কলাম: বাণীর শিরোনাম, নাম ও বক্তব্য */}
              <div className="md:col-span-8 lg:col-span-9 text-center md:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-[#c89b3c]/40 text-[#8a6519] text-xs sm:text-sm font-bold mb-2">
                  <Quote className="w-3.5 h-3.5 text-[#c89b3c]" />
                  <span>{t('president_speech_badge', 'শাখা সভাপতির বাণী')}</span>
                </div>

                <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-3 tracking-tight">
                  {data.presidentInfo.name}
                </h3>

                {data.presidentInfo.speech && (
                  <div className="relative md:pl-4 md:border-l-2 md:border-[#c89b3c]/70 mb-5">
                    <p className="text-[15.5px] sm:text-[17px] text-gray-700 leading-relaxed italic">
                      "{data.presidentInfo.speech}"
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-center md:justify-start">
                  <button
                    type="button"
                    onClick={() => onNavigate('leadership')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#12432f] text-[#12432f] hover:bg-[#12432f] hover:text-white rounded-xs text-sm sm:text-base font-bold transition-all shadow-2xs cursor-pointer group"
                  >
                    <span>{t('read_more', 'বিস্তারিত পড়ুন')}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== সংবাদ ও সাংগঠনিক কার্যক্রম ===================== */}
      <section id="notice" className="py-10 bg-[#f5f1e8]/60 border-t border-b border-[#dcd4c0]/70">
        <div className="wrap">
          {/* হেডার: শিরোনাম ও ডানপাশে 'সকল সংবাদ দেখুন »' বাটন */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#12432f] tracking-tight">
              {t('news_section_title', 'সংবাদ ও সাংগঠনিক কার্যক্রম')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('news')}
              className="inline-flex items-center justify-center px-4.5 py-2.5 bg-white border border-[#12432f] hover:bg-[#12432f] text-[#12432f] hover:text-white rounded-xs text-sm sm:text-base font-bold transition-all shadow-2xs cursor-pointer self-start sm:self-auto"
            >
              <span>{t('all_news_btn', 'সকল সংবাদ দেখুন »')}</span>
            </button>
          </div>

          {/* ৩ কলাম নিউজ কার্ড গ্রিড */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {sortedNews.slice(0, 3).map((item) => (
              <article
                key={item.id}
                onClick={() => {
                  if (onSelectNews) {
                    onSelectNews(item);
                  } else {
                    onNavigate('news');
                  }
                }}
                className="bg-white border border-[#dcd4c0] border-t-4 border-t-[#12432f] rounded-xs overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col"
              >
                {/* কার্ডের উপরের অংশ: থাম্বনেইল / ফটো এরিয়া */}
                <div
                  className={`w-full aspect-video relative overflow-hidden flex items-center justify-center border-b border-[#dcd4c0] ${
                    item.croppedImageUrl || item.imageUrl ? 'bg-[#0e2a20]' : 'bg-[#e8f0ec]'
                  }`}
                >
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
                    <div className="w-10 h-12 border-2 border-emerald-800/60 rounded-xs flex flex-col items-center justify-center bg-white/70 shadow-2xs group-hover:border-emerald-900 transition-colors">
                      <FileText className="w-6 h-6 text-emerald-800/70" />
                    </div>
                  )}
                </div>

                {/* কার্ডের নিচের অংশ: তারিখ ও টাইটেল */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between bg-white">
                  <div>
                    <div className="flex items-center justify-between text-xs sm:text-sm text-gray-700 font-medium mb-2.5">
                      <span className="flex items-center gap-1.5">
                        <span className="text-sm">🗓️</span>
                        <span>[{item.date}]</span>
                      </span>
                      <span className="text-[11px] bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-0.5 rounded font-bold">
                        {item.category}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-[17px] font-bold text-[#12432f] leading-snug group-hover:text-[#c89b3c] transition-colors line-clamp-2">
                      {item.title}
                    </h3>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-emerald-800">
                    <span>সম্পূর্ণ সংবাদ পড়ুন »</span>
                    <span className="text-gray-400 font-normal">🔗 বিস্তারিত ও ছবি</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===================== ক্যাম্পাস ও কার্যক্রম ===================== */}
      <section id="campus" className="py-10 bg-transparent">
        <div className="wrap">
          {/* সেকশন হেডার */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 border-b border-[#dcd4c0] pb-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#12432f] tracking-tight">
                {t('campus_section_title', 'ক্যাম্পাস ও শিক্ষার্থী কার্যক্রম')}
              </h2>
            </div>
            <span className="text-sm sm:text-base text-gray-600 font-medium">
              {t('campus_section_subtitle', 'সান্তাহার সরকারি কলেজ ক্যাম্পাসে আমাদের বহুমুখী উদ্যোগ')}
            </span>
          </div>

          <div className="bg-white border border-[#dcd4c0] border-t-4 border-t-[#12432f] rounded-sm p-6 sm:p-8 shadow-xs">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* বাম কলাম: ক্যাম্পাস ভিজ্যুয়াল উপস্থাপনা কার্ড */}
              <div className="lg:col-span-5 flex flex-col">
                <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-[#0e2a20] via-[#12432f] to-[#0a2018] rounded-sm p-6 sm:p-7 border border-[#c89b3c]/50 text-white flex flex-col justify-between shadow-xs relative overflow-hidden group">
                  {/* ডেকোরেটিভ ওয়াটারমার্ক */}
                  <div className="absolute -right-8 -bottom-8 w-44 h-44 rounded-full bg-emerald-700/10 pointer-events-none" />

                  {/* টপ হেডার: কলেজ পরিচিতি ব্যাজ */}
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-amber-300 text-xs sm:text-sm font-bold backdrop-blur-xs border border-white/10">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{t('campus_info_badge', 'ক্যাম্পাস তথ্য')}</span>
                      </span>
                      <span className="text-xs sm:text-sm text-emerald-200/80 font-mono">
                        {data.generalSettings.establishedText || 'স্থাপিত ১৯৬৭'}
                      </span>
                    </div>
                    <h4 className="text-lg sm:text-xl font-bold text-white tracking-wide">
                      {data.generalSettings.collegeNameBn || 'সান্তাহার সরকারি কলেজ'}
                    </h4>
                    <p className="text-xs sm:text-sm text-emerald-100/80 flex items-center gap-1.5 mt-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#ecd599] flex-none" />
                      <span>{data.generalSettings.contactAddress || 'আদমদীঘি, বগুড়া (রেলওয়ে জংশন সংলগ্ন)'}</span>
                    </p>
                  </div>

                  {/* সেন্টার আইকন ও মূলনীতি */}
                  <div className="my-6 flex flex-col items-center justify-center text-center relative z-10">
                    <div className="w-18 h-18 rounded-full bg-white/10 border-2 border-[#c89b3c] flex items-center justify-center text-[#ecd599] shadow-inner group-hover:scale-105 transition-transform duration-300">
                      <GraduationCap className="w-9 h-9 text-[#ecd599]" />
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-emerald-100/90 mt-3 px-3 leading-relaxed">
                      {t('campus_motto', 'জ্ঞান, চরিত্র ও মানবতার সমন্বয়ে গড়ে উঠুক আদর্শ শিক্ষাঙ্গন')}
                    </p>
                  </div>

                  {/* বটম স্ট্রিপ: ক্যাম্পাস গ্যালারি লিংক */}
                  <div className="relative z-10 pt-3 border-t border-white/15 flex items-center justify-between text-xs sm:text-sm text-emerald-100/80">
                    <div className="flex items-center gap-1.5 text-[#ecd599] font-medium">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{t('campus_diary_badge', 'ক্যাম্পাস ও কার্যক্রম ডায়েরি')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('campus')}
                      className="text-xs sm:text-sm text-amber-300 hover:text-white font-bold hover:underline transition-colors cursor-pointer"
                    >
                      {t('view_details_link', 'বিস্তারিত দেখুন »')}
                    </button>
                  </div>
                </div>
              </div>

              {/* ডান কলাম: ট্যাবসমূহ ও গতিশীল বিবরণ */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
                {/* ট্যাব বাটনসমূহ */}
                <div>
                  <div className="flex items-center gap-1 sm:gap-2 border-b border-[#dcd4c0] pb-2 overflow-x-auto">
                    {data.campusTabs.map((tab) => {
                      const isActive = activeCampusTab === tab.tabKey;
                      const tabTitle = tab.tabTitle;
                      return (
                        <button
                          key={tab.tabKey}
                          type="button"
                          onClick={() => setActiveCampusTab(tab.tabKey)}
                          className={`px-3.5 py-2 rounded-t-xs text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer border-b-2 -mb-2 ${ isActive ? 'text-[#12432f] border-[#12432f] bg-emerald-50/70 font-bold' : 'text-gray-600 hover:text-[#12432f] border-transparent hover:border-gray-300' }`}
                        >
                          {tabTitle}
                        </button>
                      );
                    })}
                  </div>

                  {/* নির্বাচিত ট্যাবের কন্টেন্ট */}
                  {activeTabContent && (
                    <div className="pt-4">
                      <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-3 leading-snug">
                        {activeTabContent.heading}
                      </h3>
                      <p className="text-[15.5px] sm:text-base text-gray-700 leading-relaxed mb-4">
                        {activeTabContent.body}
                      </p>

                      {activeTabContent.points && activeTabContent.points.length > 0 && (
                        <div className="space-y-2 mb-6">
                          {activeTabContent.points.map((pt, i) => (
                            <div
                              key={i}
                              className="flex items-start gap-2.5 text-sm sm:text-base text-gray-700"
                            >
                              <CheckCircle2 className="w-4 h-4 text-[#12432f] flex-none mt-1" />
                              <span className="leading-snug">{pt}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* অ্যাকশন বাটন */}
                <div className="pt-4 border-t border-[#dcd4c0]">
                  <button
                    type="button"
                    onClick={() => onNavigate('campus')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#12432f] hover:bg-[#1a5d42] text-white text-sm sm:text-base font-bold rounded-xs shadow-xs hover:shadow transition-all cursor-pointer group"
                  >
                    <span>{t('know_more_activities', 'কার্যক্রম বিস্তারিত জানুন')}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== এহতেসাব বা পরামর্শ ব্যানার ===================== */}
      <section className="py-8 sm:py-10 bg-transparent">
        <div className="wrap">
          <div
            className="rounded-2xl p-6 sm:p-9 md:p-11 shadow-lg border border-[#c89b3c]/40 text-white relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, #0b2e20 0%, #12432f 55%, #082016 100%)',
            }}
          >
            {/* ব্যাকগ্রাউন্ড গোল্ডেন গ্লো অ্যাকসেন্ট */}
            <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-[#c89b3c]/10 blur-2xl pointer-events-none" />

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-center relative z-10">
              {/* বাম পাশ: এহতেসাব বা পরামর্শ টাইটেল */}
              <div className="md:col-span-4 lg:col-span-4 flex items-center justify-center md:justify-start">
                <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-bold text-white tracking-tight leading-tight text-center md:text-left">
                  {t('ehtesab_title', 'এহতেসাব বা পরামর্শ')}
                </h2>
              </div>

              {/* মাঝখানের বিশেষ ডিভাইডার লাইন (থিম অনুযায়ী সোনালী নোড ও লাইন সহ) */}
              <div className="hidden md:flex md:col-span-1 justify-center items-center self-stretch py-2">
                <div className="flex flex-col items-center justify-between h-full min-h-[140px]">
                  <span className="w-2.5 h-3.5 border border-[#c89b3c] rounded-xs bg-[#c89b3c]/20" />
                  <div className="w-[1.5px] flex-1 bg-[#c89b3c]/60 my-1" />
                  <span className="w-2.5 h-3.5 border border-[#c89b3c] rounded-xs bg-[#c89b3c]/20" />
                </div>
              </div>

              {/* ডান পাশ: অনুচ্ছেদ ও অ্যাকশন বাটন */}
              <div className="md:col-span-7 lg:col-span-7 flex flex-col justify-center text-center md:text-left">
                <p className="text-base sm:text-lg text-emerald-50/95 leading-relaxed mb-6 font-normal">
                  {t('ehtesab_desc', 'এহতেসাব মানে অনুসন্ধান, সমালোচনা, পরীক্ষা-নিরীক্ষা, যাচাই-বাছাই, মূল্যায়ন, ফলাফল প্রত্যাশা, পুণ্য, নেকি বা সওয়াবের আশা ও আত্মজিজ্ঞাসা ইত্যাদি। মুহাসাবা শব্দটি আরবি হিসাব শব্দ থেকে এসেছে। হিসাব শব্দটি এসেছে হাসব শব্দ থেকে; যার আভিধানিক অর্থ হলো যথেষ্ট, পর্যাপ্ত, যথাযথ ইত্যাদি')}
                </p>

                <div>
                  <button
                    type="button"
                    onClick={() => onNavigate('contact')}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#c89b3c] hover:bg-[#b3852b] text-white font-bold text-base sm:text-lg rounded-md transition-all shadow-md hover:shadow-lg cursor-pointer group"
                  >
                    <span>{t('ehtesab_btn', 'এহতেসাব /পরামর্শ দিন')}</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== নোটিশ PDF ভিউয়ার মোডাল ===================== */}
      {viewingPdfNotice && (
        <NoticePdfModal
          notice={viewingPdfNotice}
          onClose={() => setViewingPdfNotice(null)}
          collegeName="সান্তাহার সরকারি কলেজ"
          sourceNote={data.generalSettings.collegeOfficialNoticeSource}
        />
      )}

      {/* ===================== ফ্লোটিং টোস্ট মেসেজ ===================== */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-[#0e2a20] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded shadow-2xl border border-[#c89b3c] flex items-center gap-2 animate-bounce">
          <span className="w-2 h-2 rounded-full bg-[#c89b3c]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
