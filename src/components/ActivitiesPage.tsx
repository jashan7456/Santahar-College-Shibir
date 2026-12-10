import React, { useState } from 'react';
import { SiteData } from '../types';
import { ArrowLeft, CheckCircle2, Calendar, BookOpen, Heart, Sparkles, Clock, Compass } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface ActivitiesPageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
}

export const ActivitiesPage: React.FC<ActivitiesPageProps> = ({ data, onNavigate }) => {
  const { t } = useLanguage();
  const [activeTabKey, setActiveTabKey] = useState('intro');

  const currentTab =
    data.campusTabs.find((t) => t.tabKey === activeTabKey) || data.campusTabs[0];

  return (
    <div className="py-10">
      <div className="wrap">
        <div className="mb-6">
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
              {t('activities_page_title', 'ক্যাম্পাস ও সাংগঠনিক কার্যক্রম')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {t('activities_page_sub', 'সান্তাহার সরকারি কলেজ ক্যাম্পাসে শিক্ষার্থীদের শিক্ষা, নৈতিকতা ও ব্যক্তিত্ব বিকাশে আমাদের নিরন্তর কর্মসূচি')}
            </p>
          </div>
        </div>

        {/* Tab Navigation Controls */}
        <div className="tab-row mb-8 flex flex-wrap gap-2.5">
          {data.campusTabs.map((tab) => (
            <button
              key={tab.tabKey}
              className={`px-5 py-2.5 text-sm sm:text-base font-bold rounded-xs border transition-colors cursor-pointer ${
                activeTabKey === tab.tabKey
                  ? 'bg-[#12432f] text-white border-[#12432f]'
                  : 'bg-white text-gray-800 border-[#dcd4c0] hover:bg-emerald-50'
              }`}
              onClick={() => setActiveTabKey(tab.tabKey)}
            >
              {tab.tabTitle}
            </button>
          ))}
        </div>

        {/* Active Tab Main Card */}
        <div className="bg-white border border-[#dcd4c0] p-6 md:p-8 rounded-sm mb-12 shadow-xs">
          <div className="flex flex-col lg:flex-row gap-8 items-start">
            {currentTab ? (
              <div className="flex-1">
                <span className="text-xs sm:text-sm font-bold text-[#8a6519] uppercase tracking-wider block mb-2">
                  {t('activities_feature_title', 'শাখা কার্যক্রম বিবরণী · সান্তাহার সরকারি কলেজ')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#12432f] mb-4">
                  {currentTab.heading}
                </h2>
                <p className="text-[#3a463f] text-base sm:text-lg leading-relaxed mb-6 font-medium">
                  {currentTab.body}
                </p>

                {currentTab.points && currentTab.points.length > 0 && (
                  <div className="space-y-3 pt-4 border-t border-[#dcd4c0]">
                    <h4 className="font-bold text-emerald-950 text-base sm:text-lg">
                      {t('activities_points_title', 'মূল বৈশিষ্ট্য ও অন্তর্ভুক্ত বিষয়সমূহ:')}
                    </h4>
                    <ul className="space-y-3">
                      {currentTab.points.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-3 text-base sm:text-[16.5px] text-[#3a463f]">
                          <CheckCircle2 className="w-5 h-5 text-[#c89b3c] flex-none mt-0.5" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 text-sm sm:text-base text-gray-600 py-4">
                কার্যক্রম সংক্রান্ত বিস্তারিত তথ্য এখনো যুক্ত করা হয়নি।
              </div>
            )}

            <div className="w-full lg:w-80 bg-gradient-to-br from-[#12432f] to-[#0c2a1f] text-white p-6 rounded-sm flex flex-col justify-between">
              <div>
                <h4 className="text-amber-300 font-bold text-lg mb-2.5">
                  {t('activities_join_box_title', 'সরাসরি যুক্ত হতে চান?')}
                </h4>
                <p className="text-sm text-emerald-100 mb-5 leading-relaxed">
                  {t('activities_join_box_desc', 'সান্তাহার সরকারি কলেজের যেকোনো বর্ষের শিক্ষার্থী আমাদের নিয়মিত সাপ্তাহিক স্টাডি সার্কেল ও সেমিনারে অংশ নিতে পারবেন।')}
                </p>
              </div>
              <button
                onClick={() => onNavigate('supporter-form')}
                className="btn btn-gold text-sm sm:text-base py-2.5 px-4 w-full cursor-pointer font-bold"
              >
                {t('about_fill_form_btn', 'সমর্থক ফরম পূরণ করুন')}
              </button>
            </div>
          </div>
        </div>

        {/* Highlighted Services Cards */}
        <div className="mb-10">
          <h3 className="text-2xl sm:text-3xl font-bold text-[#12432f] mb-6">
            {t('activities_title', 'শিক্ষার্থীবান্ধব সার্বক্ষণিক সেবাসমূহ')}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="card-plain bg-white border border-[#dcd4c0] p-6 rounded-xs">
              <BookOpen className="w-8 h-8 text-[#c89b3c] mb-3" />
              <h4 className="font-bold text-lg sm:text-xl text-[#12432f] mb-2">
                {t('activity_service', 'বই ব্যাংক ও সহায়তা')}
              </h4>
              <p className="text-base text-gray-700 leading-relaxed">
                {t('activity_service_desc', 'দরিদ্র ও মেধাবী শিক্ষার্থীদের মাঝে পাঠ্যবই, বিগত বছরের প্রশ্নব্যাংক এবং হ্যান্ডনোট বিনামূল্যে বিতরণ ও ধার প্রদান।')}
              </p>
            </div>

            <div className="card-plain bg-white border border-[#dcd4c0] p-6 rounded-xs">
              <Heart className="w-8 h-8 text-rose-600 mb-3" />
              <h4 className="font-bold text-lg sm:text-xl text-[#12432f] mb-2">
                {t('activity_blood', 'জরুরি রক্তদান ফোরাম')}
              </h4>
              <p className="text-base text-gray-700 leading-relaxed">
                {t('activity_blood_desc', 'কলেজের শিক্ষার্থী ও স্থানীয় সান্তাহার ও আদমদীঘি এলাকার রোগীদের জন্য জরুরি রক্তদাতার সার্বক্ষণিক ডাটাবেজ।')}
              </p>
            </div>

            <div className="card-plain bg-white border border-[#dcd4c0] p-6 rounded-xs">
              <Sparkles className="w-8 h-8 text-amber-500 mb-3" />
              <h4 className="font-bold text-lg sm:text-xl text-[#12432f] mb-2">
                {t('activity_clean', 'পরিচ্ছন্ন ক্যাম্পাস ও পরিবেশ')}
              </h4>
              <p className="text-base text-gray-700 leading-relaxed">
                {t('activity_clean_desc', 'ক্যাম্পাস প্রাঙ্গণ পরিচ্ছন্ন রাখা এবং সবুজায়নের লক্ষ্যে পরিবেশবান্ধব উদ্যোগ গ্রহণ।')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
