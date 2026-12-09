import React, { useState } from 'react';
import { SiteData, ScholarshipSubmission } from '../types';
import { addScholarshipSubmission } from '../utils/storage';
import { ArrowLeft, Award, BookOpen, CheckCircle, Clock, AlertCircle } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface ScholarshipPageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
  onFormSubmitted?: () => void;
}

export const ScholarshipPage: React.FC<ScholarshipPageProps> = ({
  data,
  onNavigate,
  onFormSubmitted,
}) => {
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    applicantName: '',
    collegeRoll: '',
    department: 'বিজ্ঞান বিভাগ (এইচএসসি)',
    gpa: '',
    phone: '',
    familyIncome: '',
    reason: '',
  });

  const [submittedEntry, setSubmittedEntry] = useState<ScholarshipSubmission | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.applicantName.trim() || !formData.collegeRoll.trim() || !formData.phone.trim()) {
      setErrorMsg('নাম, রোল এবং মোবাইল নম্বর দেওয়া আবশ্যক।');
      return;
    }

    try {
      const saved = addScholarshipSubmission(formData);
      setSubmittedEntry(saved);
      if (onFormSubmitted) onFormSubmitted();
    } catch (err) {
      setErrorMsg('আবেদন পাঠাতে সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।');
    }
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
              {t('scholarship_title', 'শিক্ষাবৃত্তি ও মেধা অন্বেষণ পরীক্ষা ২০২৬')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {t('scholarship_sub', 'সান্তাহার সরকারি কলেজের অসচ্ছল ও মেধাবী শিক্ষার্থীদের এককালীন শিক্ষা অনুদান ও পুরস্কার')}
            </p>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          <div className="card-plain bg-white border border-[#dcd4c0] p-6 rounded-xs">
            <Award className="w-9 h-9 text-[#c89b3c] mb-3" />
            <h3 className="font-bold text-[#12432f] text-lg sm:text-xl mb-2.5">
              {t('scholarship_cat_title', 'বৃত্তি ক্যাটাগরি')}
            </h3>
            <p className="text-sm sm:text-[15.5px] text-gray-700 leading-relaxed whitespace-pre-line font-medium">
              {t('scholarship_cat_desc', '১. সাধারণ মেধা অন্বেষণ বৃত্তি (পরীক্ষার ফলাফলের ভিত্তিতে)\n২. অসচ্ছল ও এতিম শিক্ষার্থী সহায়তা ফান্ড\n৩. পাঠ্যবই ও টেস্ট পেপার অনুদান')}
            </p>
          </div>

          <div className="card-plain bg-white border border-[#dcd4c0] p-6 rounded-xs">
            <BookOpen className="w-9 h-9 text-emerald-800 mb-3" />
            <h3 className="font-bold text-[#12432f] text-lg sm:text-xl mb-2.5">
              {t('scholarship_syl_title', 'পরীক্ষার সিলেবাস')}
            </h3>
            <p className="text-sm sm:text-[15.5px] text-gray-700 leading-relaxed whitespace-pre-line font-medium">
              {t('scholarship_syl_desc', '• সাধারণ জ্ঞান ও বাংলাদেশ পরিচিতি (৩০ নম্বর)\n• ইসলামী ইতিহাস ও সংস্কৃতি (৩০ নম্বর)\n• বাংলা সাহিত্য ও সমসাময়িক বিজ্ঞান (৪০ নম্বর)')}
            </p>
          </div>

          <div className="card-plain bg-white border border-[#dcd4c0] p-6 rounded-xs">
            <Clock className="w-9 h-9 text-[#b8892b] mb-3" />
            <h3 className="font-bold text-[#12432f] text-lg sm:text-xl mb-2.5">
              {t('scholarship_time_title', 'আবেদনের সময়সীমা')}
            </h3>
            <p className="text-sm sm:text-[15.5px] text-gray-700 leading-relaxed font-medium">
              {t('scholarship_time_desc', 'সান্তাহার সরকারি কলেজের যেকোনো নিয়মিত শিক্ষার্থী অনলাইন অথবা শাখা কার্যালয়ে সরাসরি ফরম জমা দিতে পারবেন।')}
            </p>
          </div>
        </div>

        {/* Application Form */}
        <div className="max-w-2xl mx-auto bg-white border border-[#dcd4c0] p-6 sm:p-8 rounded-sm shadow-xs mb-10">
          <h2 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-2 pb-3 border-b border-[#dcd4c0]">
            {t('scholarship_form_title', 'শিক্ষাবৃত্তি অনলাইন আবেদন ফরম')}
          </h2>

          {submittedEntry ? (
            <div className="py-6 text-center space-y-3.5">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
                <CheckCircle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-[#12432f]">
                {t('scholarship_success_msg', 'আপনার শিক্ষাবৃত্তি আবেদনটি সফলভাবে গৃহীত হয়েছে!')}
              </h3>
              <p className="text-sm text-gray-700">
                আবেদন আইডি: <strong className="text-emerald-900 font-bold">{submittedEntry.id}</strong> · স্ট্যাটাস: {submittedEntry.status}
              </p>
              <p className="text-sm text-gray-600 max-w-md mx-auto">
                শাখার শিক্ষাবৃত্তি কমিটি আপনার তথ্য যাচাই করে এসএমএস বা ফোনের মাধ্যমে পরীক্ষার সময় ও ফলাফল অবহিত করবে।
              </p>
              <button
                onClick={() => setSubmittedEntry(null)}
                className="btn btn-gold text-sm sm:text-base py-2 px-5 mt-2 cursor-pointer font-bold"
              >
                আরেকটি আবেদন করুন
              </button>
            </div>
          ) : (
            <form onSubmit={handleApply} className="space-y-4 pt-3">
              {errorMsg && (
                <div className="p-3 bg-red-50 text-red-700 text-sm font-medium rounded flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 flex-none" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('scholarship_name_label', 'আবেদনকারীর নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.applicantName}
                    onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                    placeholder="আপনার পূর্ণ নাম"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('scholarship_roll_label', 'কলেজ রোল নম্বর *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.collegeRoll}
                    onChange={(e) => setFormData({ ...formData, collegeRoll: e.target.value })}
                    placeholder="রোল নম্বর"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('scholarship_dept_label', 'শ্রেণি ও বিভাগ *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="উদা: একাদশ বিজ্ঞান / ডিগ্রি / অনার্স"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('scholarship_gpa_label', 'বিগত পরীক্ষার জিপিএ / বিভাগ')}
                  </label>
                  <input
                    type="text"
                    value={formData.gpa}
                    onChange={(e) => setFormData({ ...formData, gpa: e.target.value })}
                    placeholder="উদা: ৫.০০ বা ৪.৮০"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('scholarship_phone_label', 'মোবাইল নম্বর *')}
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                  {t('scholarship_income_label', 'পরিবারের আনুমানিক মাসিক আয় (টাকায়)')}
                </label>
                <input
                  type="text"
                  value={formData.familyIncome}
                  onChange={(e) => setFormData({ ...formData, familyIncome: e.target.value })}
                  placeholder="উদা: ৮,০০০ টাকা"
                  className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div>
                <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                  {t('scholarship_reason_label', 'বৃত্তির প্রয়োজনীয়তার সংক্ষিপ্ত বিবরণ')}
                </label>
                <textarea
                  rows={3}
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  placeholder="আপনার পারিবারিক অবস্থা বা বৃত্তির প্রয়োজন কেন তা সংক্ষেপে লিখুন..."
                  className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="btn btn-gold text-sm sm:text-base py-2.5 px-7 cursor-pointer font-bold"
                >
                  {t('scholarship_submit_btn', 'বৃত্তি আবেদন পাঠান')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
