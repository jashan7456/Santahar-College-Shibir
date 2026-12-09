import React, { useState } from 'react';
import { CollegeNotice, GeneralSettings } from '../types';
import {
  Search,
  Download,
  FileText,
  Calendar,
  Filter,
  X,
  ArrowLeft,
  Share2,
  Check,
  Loader2,
} from 'lucide-react';
import { NoticePdfModal } from './NoticePdfModal';
import { downloadNoticePdf } from '../utils/pdfDownloader';
import { useLanguage } from '../i18n/LanguageContext';
import { sortItemsByDate } from '../utils/dateUtils';
import { formatNoticeDisplayTitle } from '../utils/fileBlobHelper';

interface CollegeNoticePageProps {
  notices: CollegeNotice[];
  settings: GeneralSettings;
  onNavigate: (page: string) => void;
  initialSelectedNotice?: CollegeNotice | null;
}

export const CollegeNoticePage: React.FC<CollegeNoticePageProps> = ({
  notices,
  settings,
  onNavigate,
  initialSelectedNotice,
}) => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('সকল');
  const [activeModalNotice, setActiveModalNotice] = useState<CollegeNotice | null>(
    initialSelectedNotice || null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingNoticeId, setDownloadingNoticeId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const categories = Array.from(
    new Set([
      'সকল',
      'এইচএসসি',
      'ডিগ্রী (পাস)',
      'অনার্স',
      'পরীক্ষা',
      'ভর্তি',
      'একাডেমিক',
      ...notices.map((n) => n.category).filter(Boolean),
    ])
  );

  // Sort notices by date descending (latest date on top, oldest date at the bottom)
  const sortedNotices = sortItemsByDate<CollegeNotice>(notices);

  const filteredNotices = sortedNotices.filter((notice) => {
    const matchesSearch =
      notice.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (notice.content || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      notice.date.includes(searchTerm);
    const matchesCategory =
      selectedCategory === 'সকল' ||
      notice.category === selectedCategory ||
      notice.category.includes(selectedCategory) ||
      (selectedCategory.includes('ডিগ্রি') && notice.category.includes('ডিগ্রী')) ||
      (selectedCategory.includes('ডিগ্রী') && notice.category.includes('ডিগ্রি'));
    return matchesSearch && matchesCategory;
  });

  const handleDownloadNotice = async (notice: CollegeNotice) => {
    try {
      setDownloadingNoticeId(notice.id);
      showToast(t('notice_download_preparing', 'PDF প্রস্তুত ও ডাউনলোড হচ্ছে...'));
      await downloadNoticePdf(
        notice,
        'সান্তাহার সরকারি কলেজ',
        settings.collegeOfficialNoticeSource
      );
      showToast(t('notice_download_complete', 'PDF ডাউনলোড সম্পন্ন হয়েছে!'));
    } catch (error) {
      console.error('PDF error:', error);
      showToast(t('notice_download_error', 'PDF ডাউনলোড ত্রুটি, ভিউয়ার ব্যবহার করুন।'));
    } finally {
      setDownloadingNoticeId(null);
    }
  };

  const handleShareNotice = (notice: CollegeNotice) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(
        `[সান্তাহার সরকারি কলেজ নোটিশ] ${notice.title} (${notice.date})\nবিস্তারিত দেখুন: https://sgcshibir.bond/`
      );
      setCopiedId(notice.id);
      showToast(t('notice_share_copied', 'নোটিশ লিংক কপি করা হয়েছে!'));
      setTimeout(() => setCopiedId(null), 2500);
    }
  };

  return (
    <div className="py-10">
      <div className="wrap">
        {/* Breadcrumb / Back button */}
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 text-emerald-800 font-semibold text-sm sm:text-base hover:text-emerald-950 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('back_to_home', 'হোমে ফিরে যান')}</span>
          </button>
          <span className="text-sm sm:text-base text-gray-600 font-medium">
            সর্বমোট নোটিশ: {filteredNotices.length} টি
          </span>
        </div>

        {/* Header Title */}
        <div className="section-head">
          <div>
            <h1 className="section-title text-2xl md:text-3xl">
              {t('notice_title', 'সান্তাহার সরকারি কলেজ নোটিশ বোর্ড')}
            </h1>
            <p className="section-sub mb-4">
              {t('notice_sub', 'এইচএসসি, ডিগ্রি (পাস), অনার্স, ভর্তি ও পরীক্ষা সংক্রান্ত সান্তাহার কলেজের সাম্প্রতিক সকল অফিশিয়াল নোটিশ')}
            </p>
          </div>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="bg-white border border-[#dcd4c0] p-4 sm:p-5 rounded-sm mb-8 shadow-xs">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            {/* Search Input */}
            <div className="relative w-full md:w-88">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="নোটিশের শিরোনাম বা বিষয় খুঁজুন..."
                className="w-full pl-10 pr-4 py-2.5 border border-[#dcd4c0] rounded-sm text-sm sm:text-base focus:outline-none focus:border-emerald-800"
              />
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
              <span className="text-xs sm:text-sm font-semibold text-gray-600 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                ফিল্টার:
              </span>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs sm:text-sm rounded-sm transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#12432f] text-white font-semibold'
                      : 'bg-[#f1ece0] text-[#12432f] hover:bg-[#e5efe8]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Notice List Table Card */}
        <div className="college-notice-box mb-8">
          {filteredNotices.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-40 text-emerald-800" />
              <p className="text-base sm:text-lg font-semibold text-gray-800">
                {notices.length === 0
                  ? 'বর্তমানে কোনো নোটিশ প্রকাশিত নেই'
                  : 'কোনো নোটিশ পাওয়া যায়নি'}
              </p>
              <p className="text-sm sm:text-base mt-1 text-gray-500">
                {notices.length === 0
                  ? 'নতুন নোটিশ বা বিজ্ঞপ্তি প্রকাশিত হলে এখানে দেখতে পাবেন।'
                  : 'অন্য কোনো শব্দ বা ক্যাটাগরি পরিবর্তন করে দেখুন।'}
              </p>
            </div>
          ) : (
            <>
              {/* মোবাইল কার্ড ভিউ: কোনো বাটন ছাড়া পরিচ্ছন্ন নোটিশ লিস্ট (শিরোনামে ক্লিক করলেই নোটিশ ওপেন হবে) */}
              <div className="block sm:hidden divide-y divide-gray-100">
                {filteredNotices.map((notice) => (
                  <div
                    key={notice.id}
                    onClick={() => setActiveModalNotice(notice)}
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
                            জরুরি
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
                          setActiveModalNotice(notice);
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
                      {t('notice_th_date', 'তারিখ')}
                    </th>
                    <th className="py-3.5 px-3 sm:px-5 text-left text-sm sm:text-base font-bold tracking-wide w-[18%] sm:w-[15%]">
                      {t('notice_th_category', 'ক্যাটাগরি')}
                    </th>
                    <th className="py-3.5 px-3 sm:px-6 text-left text-sm sm:text-base font-bold tracking-wide w-[48%] sm:w-[52%]">
                      {t('notice_th_title', 'বিজ্ঞপ্তির শিরোনাম')}
                    </th>
                    <th className="py-3.5 px-4 sm:px-6 text-right text-sm sm:text-base font-bold tracking-wide w-[14%] sm:w-[15%]">
                      {t('notice_th_action', 'অ্যাকশন')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5ded0]">
                  {filteredNotices.map((notice) => (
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
                              onClick={() => setActiveModalNotice(notice)}
                              className="text-left font-bold text-[#12432f] hover:text-[#b8892b] text-[15px] sm:text-[16.5px] leading-snug transition-colors cursor-pointer"
                              title="বিজ্ঞপ্তিটি দেখুন"
                            >
                              {formatNoticeDisplayTitle(notice.title)}
                            </button>
                            {notice.isImportant && (
                              <span className="px-2 py-0.5 rounded bg-[#fee2e2] text-[#dc2626] border border-red-200 text-xs font-bold flex-none whitespace-nowrap">
                                জরুরি
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* অ্যাকশন কলাম */}
                      <td className="py-3.5 px-4 sm:px-6 align-middle text-right">
                        <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setActiveModalNotice(notice)}
                            className="px-3 py-1 rounded border border-gray-300 text-xs sm:text-sm text-gray-700 bg-white hover:bg-gray-100 hover:border-gray-400 font-medium transition-colors shadow-2xs cursor-pointer"
                            title="PDF ভিউয়ার ওপেন করুন"
                          >
                            {t('notice_btn_view', 'দেখুন')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadNotice(notice)}
                            disabled={downloadingNoticeId === notice.id}
                            className="p-1.5 text-gray-600 hover:text-emerald-800 hover:bg-emerald-50 rounded transition-colors cursor-pointer"
                            title="সরাসরি PDF ডাউনলোড করুন"
                          >
                            {downloadingNoticeId === notice.id ? (
                              <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareNotice(notice)}
                            className="p-1.5 text-gray-600 hover:text-emerald-800 hover:bg-gray-100 rounded transition-colors cursor-pointer"
                            title="নোটিশ লিংক কপি করুন"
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

          <div className="notice-footer mt-4 pt-3 border-t border-[#dcd4c0] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-gray-700">
            <span className="font-medium text-center sm:text-left">
              সান্তাহার সরকারি কলেজ প্রশাসন কর্তৃক প্রকাশিত নোটিশসমূহ সরাসরি ছাত্রশিবির তথ্য শাখায় সংগ্রহ ও হালনাগাদ করা হয়।
            </span>
            <span className="source-tag text-xs sm:text-sm">{settings.collegeOfficialNoticeSource}</span>
          </div>
        </div>

        {/* Notice Info Box */}
        <div className="card-plain bg-white border border-[#dcd4c0] p-6 rounded-sm">
          <h3 className="text-lg font-bold text-[#12432f] mb-2 flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#c89b3c]" />
            <span>
              সান্তাহার সরকারি কলেজের শিক্ষার্থীদের জন্য জরুরি নির্দেশনা
            </span>
          </h3>
          <p className="text-sm text-[#3a463f] leading-relaxed">
            এইচএসসি, ডিগ্রি ও অনার্স ফরম পূরণ, পরীক্ষার প্রবেশপত্র সংগ্রহ, ফি প্রদান কিংবা ভর্তি সংক্রান্ত যে কোনো জটিলতায় সরাসরি কলেজ প্রশাসনিক ভবনের অফিস কক্ষে যোগাযোগ করুন। যে কোনো আইটি বা ফরম পূরণের সহযোগিতায় ছাত্রশিবির সান্তাহার কলেজ শাখার হেল্পডেস্ক সর্বদা সাধারণ শিক্ষার্থীদের পাশে রয়েছে।
          </p>
        </div>
      </div>

      {/* Notice Detail Modal (Official PDF Viewer) */}
      {activeModalNotice && (
        <NoticePdfModal
          notice={activeModalNotice}
          onClose={() => setActiveModalNotice(null)}
          collegeName="সান্তাহার সরকারি কলেজ"
          sourceNote={settings.collegeOfficialNoticeSource}
        />
      )}

      {/* Floating Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-[#0e2a20] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded shadow-2xl border border-[#c89b3c] flex items-center gap-2 animate-bounce">
          <span className="w-2 h-2 rounded-full bg-[#c89b3c]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
