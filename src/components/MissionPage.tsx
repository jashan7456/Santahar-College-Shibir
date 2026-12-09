import React from 'react';
import { SiteData } from '../types';
import { ArrowLeft, CheckCircle2, Flag, Compass, Users, Sparkles, BookOpen, Globe2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface MissionPageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
}

export const MissionPage: React.FC<MissionPageProps> = ({ data, onNavigate }) => {
  const { t } = useLanguage();

  const getIcon = (type: string) => {
    switch (type) {
      case 'dawah':
        return <Compass className="w-6 h-6 text-[#c89b3c]" />;
      case 'organization':
        return <Users className="w-6 h-6 text-[#c89b3c]" />;
      case 'training':
        return <Sparkles className="w-6 h-6 text-[#c89b3c]" />;
      case 'education':
        return <BookOpen className="w-6 h-6 text-[#c89b3c]" />;
      case 'revolution':
      default:
        return <Globe2 className="w-6 h-6 text-[#c89b3c]" />;
    }
  };

  const toLocalNumeral = (num: number) => {
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).split('').map(d => bnDigits[Number(d)] || d).join('');
  };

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
              {t('mission_page_title', 'ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য ও ৫ দফা কর্মসূচি')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {t('mission_page_sub', 'বাংলাদেশ ইসলামী ছাত্রশিবিরের আদর্শিক রূপরেখা ও সান্তাহার সরকারি কলেজ শাখার অঙ্গীকার')}
            </p>
          </div>
        </div>

        {/* Mission Goal Banner */}
        <div className="bg-[#12432f] text-white p-6 sm:p-8 rounded-sm mb-10 border-l-4 border-[#c89b3c]">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm sm:text-base mb-2.5 uppercase tracking-wide">
            <Flag className="w-4 h-4" /> {t('goal_badge', 'ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য')}
          </div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold mb-3 leading-snug">
            {data.missionSection.title}
          </h2>
          <p className="text-emerald-100 text-base sm:text-lg lg:text-xl leading-relaxed max-w-4xl font-medium">
            {data.missionSection.description}
          </p>
        </div>

        {/* 5-Point Program Detailed Grid */}
        <div className="mb-12">
          <h3 className="text-2xl sm:text-3xl font-bold text-[#12432f] mb-6 flex items-center gap-2">
            <span>{t('program_title', 'বাংলাদেশ ইসলামী ছাত্রশিবিরের ৫ দফা কর্মসূচি')}</span>
          </h3>

          <div className="space-y-6">
            {data.missionSection.programs.map((prog, index) => (
              <div
                key={prog.id}
                className="card-plain border-l-4 border-l-[#12432f] hover:border-l-[#c89b3c] transition-all bg-white p-5 sm:p-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-950 font-bold text-base flex items-center justify-center flex-none">
                      {`${toLocalNumeral(0)}${toLocalNumeral(index + 1)}`}
                    </span>
                    <h4 className="text-xl sm:text-2xl font-bold text-[#12432f] m-0">
                      {prog.name}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2 text-base text-[#b8892b] font-bold">
                    {getIcon(prog.iconType)}
                  </div>
                </div>

                <div className="pl-0 sm:pl-12">
                  <p className="text-[#2b332d] text-base sm:text-[17px] leading-relaxed font-medium">
                    {prog.details}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Student Charter */}
        <div className="card-plain bg-[#faf7f0] border border-[#dcd4c0] p-6 sm:p-8 mb-8 rounded-xs">
          <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-4">
            {t('mission_charter_title', 'সান্তাহার সরকারি কলেজের একজন ছাত্রশিবির কর্মীর চারিত্রিক বৈশিষ্ট্য')}
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 text-base sm:text-[16.5px] text-[#3a463f]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#c89b3c] flex-none mt-0.5" />
              <span>{t('mission_charter_1', 'নিয়মিত নামাজ আদায় ও কুরআন তিলাওয়াত অনুশীলন')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#c89b3c] flex-none mt-0.5" />
              <span>{t('mission_charter_2', 'শ্রেণিকক্ষে উপস্থিতি ও পরীক্ষায় সর্বোত্তম ফলাফল অর্জনের চেষ্টা')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#c89b3c] flex-none mt-0.5" />
              <span>{t('mission_charter_3', 'শিক্ষক-শিক্ষিকাদের প্রতি সর্বোচ্চ শ্রদ্ধা ও শিষ্টাচার প্রদর্শন')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#c89b3c] flex-none mt-0.5" />
              <span>{t('mission_charter_4', 'সহপাঠীদের যেকোনো বিপদে আন্তরিক সহযোগিতার হাত বাড়িয়ে দেওয়া')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#c89b3c] flex-none mt-0.5" />
              <span>{t('mission_charter_5', 'ধূমপান, মাদক ও অশ্লীলতা থেকে নিজেকে সম্পূর্ণরূপে মুক্ত রাখা')}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#c89b3c] flex-none mt-0.5" />
              <span>{t('mission_charter_6', 'ক্যাম্পাসের শিক্ষাবান্ধব ও শান্তিপূর্ণ পরিবেশ বজায় রাখতে সচেষ্ট থাকা')}</span>
            </li>
          </ul>
        </div>

        {/* Action button */}
        <div className="flex justify-center gap-4 flex-wrap">
          <button
            onClick={() => onNavigate('supporter-form')}
            className="btn btn-gold text-sm sm:text-base py-2.5 px-6 cursor-pointer font-bold"
          >
            {t('mission_join_cta', 'আপনিও যুক্ত হোন (সমর্থক ফরম) »')}
          </button>
          <button
            onClick={() => onNavigate('leadership')}
            className="btn btn-outline text-sm sm:text-base py-2.5 px-6 cursor-pointer font-bold"
          >
            {t('nav_leadership', 'নেতৃত্ব ও শাখা পরিষদ')}
          </button>
        </div>
      </div>
    </div>
  );
};
