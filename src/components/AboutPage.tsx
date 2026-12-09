import React from 'react';
import { SiteData } from '../types';
import { ArrowLeft, BookOpen, GraduationCap, Building2, MapPin, Calendar, HeartHandshake } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface AboutPageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ data, onNavigate }) => {
  const { t } = useLanguage();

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
              {t('about_page_title', 'সংক্ষিপ্ত পরিচিতি ও ইতিহাস')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {data.generalSettings.orgNameBn} — {data.generalSettings.orgBranchBn}
            </p>
          </div>
        </div>

        {/* Big Emblem & Core Banner */}
        <div className="about-grid mb-10">
          <div className="about-emblem">
            <div className="big-emblem">
              <img
                src="/images/shibir.svg"
                alt="বাংলাদেশ ইসলামী ছাত্রশিবির লোগো"
                className="w-[100px] h-[100px] max-w-[100px] max-h-[100px] object-contain mx-auto"
                style={{ width: '100px', height: '100px' }}
              />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold">{data.generalSettings.orgNameBn}</h3>
            <p className="text-base sm:text-lg font-semibold">{data.generalSettings.orgBranchBn}</p>
            <span className="text-xs sm:text-sm bg-amber-100 text-amber-950 border border-amber-300 font-bold px-3.5 py-1.5 rounded-full inline-block mt-2 shadow-2xs">
              {data.generalSettings.establishedText}
            </span>
          </div>

          <div className="about-body">
            <h3 className="text-xl sm:text-2xl font-bold text-[#12432f]">{data.aboutText.heading}</h3>
            <p className="text-base sm:text-[17px] text-gray-700 leading-relaxed">{data.aboutText.paragraph1}</p>
            <p className="text-base sm:text-[17px] text-gray-700 leading-relaxed">{data.aboutText.paragraph2}</p>
            <div className="pt-3 border-t border-[#dcd4c0] flex items-center gap-4 text-sm font-bold text-emerald-950">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#c89b3c]" /> {data.generalSettings.contactAddress}
              </span>
            </div>
          </div>
        </div>

        {/* Detailed History Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          {/* Card 1: College History */}
          <div className="card-plain border-t-4 border-[#12432f]">
            <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-3 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#c89b3c]" />
              <span>{t('about_college_hist_title', 'সান্তাহার সরকারি কলেজের সংক্ষিপ্ত ইতিহাস')}</span>
            </h3>
            <div className="text-base sm:text-[16.5px] text-[#3a463f] leading-relaxed space-y-3">
              {data.aboutText.historyHtml ? (
                <div
                  className="space-y-3 prose prose-emerald max-w-none text-base sm:text-[16.5px]"
                  dangerouslySetInnerHTML={{ __html: data.aboutText.historyHtml }}
                />
              ) : (
                <>
                  <p>
                    {t('about_college_hist_p1', 'বগুড়া জেলার পশ্চিমাঞ্চলের প্রাচীন ও ঐতিহ্যবাহী সান্তাহার রেলওয়ে জংশন এলাকায় ১৯৬৭ সালে সান্তাহার কলেজ প্রতিষ্ঠিত হয়। পরবর্তীতে ১৯৮০ সালে কলেজটি জাতীয়করণ করা হয় এবং ‘সান্তাহার সরকারি কলেজ’ নামে পরিচিতি লাভ করে।')}
                  </p>
                  <p>
                    {t('about_college_hist_p2', 'কলেজটি রাজশাহী মাধ্যমিক ও উচ্চ মাধ্যমিক শিক্ষা বোর্ড এবং জাতীয় বিশ্ববিদ্যালয়ের অধিভুক্ত। বর্তমানে এখানে উচ্চ মাধ্যমিক (বিজ্ঞান, মানবিক, ব্যবসায় শিক্ষা), জাতীয় বিশ্ববিদ্যালয়ের অধীনে ৩ বছর মেয়াদী ডিগ্রি (পাস) এবং স্নাতক (সম্মান / অনার্স) কোর্স চালু রয়েছে।')}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Card 2: Shibir Unit History */}
          <div className="card-plain border-t-4 border-[#c89b3c]">
            <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-3 flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-[#c89b3c]" />
              <span>{t('about_shibir_role_title', 'ছাত্রশিবির সান্তাহার কলেজ শাখার ভূমিকা')}</span>
            </h3>
            <div className="text-base sm:text-[16.5px] text-[#3a463f] leading-relaxed space-y-3">
              <p>
                {t('about_shibir_role_p1', 'সান্তাহার সরকারি কলেজ ক্যাম্পাসে শিক্ষার্থীদের নৈতিক ও আদর্শিক বিকাশের লক্ষ্যে ছাত্রশিবির সুশৃঙ্খলভাবে কার্যক্রম পরিচালনা করে আসছে। তরুণ শিক্ষার্থীদের মাঝে ইসলামী মূল্যবোধ, দেশপ্রেম, শিক্ষাবান্ধব পরিবেশ এবং চারিত্রিক দৃঢ়তা অর্জনে এ শাখা নিরবচ্ছিন্ন ভূমিকা রাখছে।')}
              </p>
              <p>
                {t('about_shibir_role_p2', 'ক্যাম্পাসকে সন্ত্রাস, মাদক ও দুর্নীতিমুক্ত রাখতে সাধারণ শিক্ষার্থীদের সাথে একাত্ম হয়ে কাজ করাই আমাদের মূল লক্ষ্য। সাধারণ ছাত্র-ছাত্রীদের অধিকার আদায়ে আমরা সর্বদা সোচ্চার।')}
              </p>
            </div>
          </div>
        </div>

        {/* Core Pillars */}
        <div className="card-plain bg-white mb-10">
          <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-4">
            {t('about_pillars_title', 'আমাদের প্রধান কর্মপ্রয়াস')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="p-5 bg-[#faf7f0] border border-[#dcd4c0] rounded-xs">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-900 mb-3 font-bold text-base">
                ১
              </div>
              <h4 className="font-bold text-base sm:text-lg text-[#12432f] mb-1.5">
                {t('about_pillar_1_title', 'নৈতিক ও চারিত্রিক উৎকর্ষ')}
              </h4>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                {t('about_pillar_1_desc', 'কুরআন-সুন্নাহর ভিত্তিতে ব্যক্তিগত চরিত্র গঠন ও তাকওয়াপূর্ণ জীবনাচার চর্চা।')}
              </p>
            </div>

            <div className="p-5 bg-[#faf7f0] border border-[#dcd4c0] rounded-xs">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-900 mb-3 font-bold text-base">
                ২
              </div>
              <h4 className="font-bold text-base sm:text-lg text-[#12432f] mb-1.5">
                {t('about_pillar_2_title', 'উচ্চ মেধা ও শিক্ষাবান্ধবতা')}
              </h4>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                {t('about_pillar_2_desc', 'নিয়মিত পাঠাভ্যাস, সেরা ফলাফল অর্জন এবং দরিদ্র শিক্ষার্থীদের সহায়তা প্রদান।')}
              </p>
            </div>

            <div className="p-5 bg-[#faf7f0] border border-[#dcd4c0] rounded-xs">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-900 mb-3 font-bold text-base">
                ৩
              </div>
              <h4 className="font-bold text-base sm:text-lg text-[#12432f] mb-1.5">
                {t('about_pillar_3_title', 'সমাজসেবা ও ভ্রাতৃত্ব')}
              </h4>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
                {t('about_pillar_3_desc', 'স্বেচ্ছায় রক্তদান, দুর্যোগে ত্রাণ এবং পারস্পরিক সহযোগিতার সংস্কৃতি বিনির্মাণ।')}
              </p>
            </div>
          </div>
        </div>

        {/* Action button */}
        <div className="flex justify-center gap-4 flex-wrap">
          <button
            onClick={() => onNavigate('mission')}
            className="btn btn-gold text-sm sm:text-base py-2.5 px-6 cursor-pointer font-bold"
          >
            {t('about_view_5points_btn', 'আমাদের ৫ দফা কর্মসূচি দেখুন »')}
          </button>
          <button
            onClick={() => onNavigate('supporter-form')}
            className="btn btn-outline text-sm sm:text-base py-2.5 px-6 cursor-pointer font-bold"
          >
            {t('about_fill_form_btn', 'সমর্থক ফরম পূরণ করুন')}
          </button>
        </div>
      </div>
    </div>
  );
};

