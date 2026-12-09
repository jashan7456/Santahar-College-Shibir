import React, { useState } from 'react';
import { SiteData, SupporterSubmission } from '../types';
import { addSupporterSubmission } from '../utils/storage';
import { ArrowLeft, CheckCircle2, Printer, Download, UserPlus, ShieldAlert } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface SupporterFormPageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
  onFormSubmitted?: () => void;
}

export const SupporterFormPage: React.FC<SupporterFormPageProps> = ({
  data,
  onNavigate,
  onFormSubmitted,
}) => {
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    nameBn: '',
    nameEn: '',
    fatherName: '',
    motherName: '',
    classOrYear: 'একাদশ শ্রেণি (এইচএসসি)',
    department: 'বিজ্ঞান',
    collegeRoll: '',
    session: '২০২৬-২৭',
    phone: '',
    email: '',
    bloodGroup: 'B+',
    presentAddress: '',
    permanentAddress: '',
    hobbiesOrInterests: 'বই পড়া, সমাজসেবা',
  });

  const [submittedEntry, setSubmittedEntry] = useState<SupporterSubmission | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const classOptions = [
    'একাদশ শ্রেণি (এইচএসসি)',
    'দ্বাদশ শ্রেণি (এইচএসসি)',
    'ডিগ্রি ১ম বর্ষ',
    'ডিগ্রি ২য় বর্ষ',
    'ডিগ্রি ৩য় বর্ষ',
    'অনার্স ১ম বর্ষ',
    'অনার্স ২য় বর্ষ',
    'অনার্স ৩য় বর্ষ',
    'অনার্স ৪র্থ বর্ষ',
  ];

  const deptOptions = [
    'বিজ্ঞান বিভাগ',
    'মানবিক বিভাগ',
    'ব্যবসায় শিক্ষা বিভাগ',
    'বাংলা বিভাগ',
    'হিসাববিজ্ঞান বিভাগ',
    'রাষ্ট্রবিজ্ঞান বিভাগ',
    'ইতিহাস বিভাগ',
    'অর্থনীতি বিভাগ',
  ];

  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.nameBn.trim()) {
      setErrorMessage('অনুগ্রহ করে আপনার নাম লিখুন');
      return;
    }
    if (!formData.fatherName.trim()) {
      setErrorMessage('পিতার নাম উল্লেখ করুন');
      return;
    }
    if (!formData.collegeRoll.trim()) {
      setErrorMessage('কলেজ রোল নম্বর দিন');
      return;
    }
    if (!formData.phone.trim()) {
      setErrorMessage('মোবাইল নম্বর প্রদান করুন');
      return;
    }
    if (!formData.presentAddress.trim()) {
      setErrorMessage('বর্তমান ঠিকানা লিখুন');
      return;
    }

    try {
      const saved = addSupporterSubmission(formData);
      setSubmittedEntry(saved);
      if (onFormSubmitted) onFormSubmitted();
    } catch (err) {
      setErrorMessage('আবেদন সংরক্ষণ করতে সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।');
    }
  };

  const handlePrint = () => {
    window.print();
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

        {/* Header */}
        <div className="section-head">
          <div>
            <h1 className="section-title text-2xl sm:text-3xl lg:text-4xl font-bold">
              {t('supporter_form_page_title', 'অনলাইন সমর্থক ফরম ও সদস্য অন্তর্ভুক্তি')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {t('orgName', data.generalSettings.orgNameBn)}, {t('orgBranch', data.generalSettings.orgBranchBn)}
            </p>
          </div>
        </div>

        {submittedEntry ? (
          /* Submission Success Voucher / Receipt */
          <div className="max-w-2xl mx-auto bg-white border-2 border-[#12432f] p-6 sm:p-8 rounded-sm shadow-md print:m-0 print:border-none">
            <div className="text-center pb-6 border-b border-[#dcd4c0]">
              <div className="w-16 h-16 mx-auto mb-2">
                <img
                  src="/images/shibir.svg"
                  alt="বাংলাদেশ ইসলামী ছাত্রশিবির লোগো"
                  className="w-full h-full object-contain"
                />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#12432f]">
                {t('orgName', 'বাংলাদেশ ইসলামী ছাত্রশিবির')}
              </h2>
              <p className="text-base font-bold text-[#b8892b]">
                {t('orgBranch', 'সান্তাহার সরকারি কলেজ শাখা')}
              </p>
              <div className="mt-3 inline-block bg-emerald-100 text-emerald-950 text-sm px-4 py-1.5 rounded-full font-bold">
                ✓ {t('supporter_receipt_success', 'সমর্থক ফরম সফলভাবে গৃহীত হয়েছে')}
              </div>
            </div>

            <div className="py-6 space-y-4 text-base">
              <div className="grid grid-cols-2 gap-4 bg-[#faf7f0] p-4 sm:p-5 border border-[#dcd4c0] text-sm sm:text-base">
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    আবেদনকারী আইডি:
                  </span>
                  <span className="font-bold text-[#12432f]">{submittedEntry.id}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    জমার সময়:
                  </span>
                  <span className="font-semibold text-gray-800">{submittedEntry.submittedAt}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    নাম:
                  </span>
                  <span className="font-bold text-[#12432f]">{submittedEntry.nameBn}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    শ্রেণি ও বিভাগ:
                  </span>
                  <span className="font-semibold text-gray-800">
                    {submittedEntry.classOrYear} ({submittedEntry.department})
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    কলেজ রোল:
                  </span>
                  <span className="font-semibold text-gray-800">{submittedEntry.collegeRoll}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    মোবাইল:
                  </span>
                  <span className="font-semibold text-gray-800">{submittedEntry.phone}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    রক্তের গ্রুপ:
                  </span>
                  <span className="font-bold text-rose-700">{submittedEntry.bloodGroup}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-xs sm:text-sm font-medium">
                    স্ট্যাটাস:
                  </span>
                  <span className="font-bold text-emerald-800">{submittedEntry.status}</span>
                </div>
              </div>

              <p className="text-sm text-gray-600 leading-relaxed text-center italic">
                আপনার আবেদনটি সান্তাহার সরকারি কলেজ শাখা ছাত্রশিবিরের দপ্তর বিভাগে সংরক্ষিত হয়েছে। খুব শীঘ্রই আমাদের সাংগঠনিক দায়িত্বশীল ভাই আপনার সাথে যোগাযোগ করবেন।
              </p>
            </div>

            <div className="pt-4 border-t border-[#dcd4c0] flex items-center justify-between gap-3 print:hidden">
              <button
                onClick={handlePrint}
                className="btn btn-gold text-sm sm:text-base py-2.5 px-5 flex items-center gap-2 cursor-pointer font-bold"
              >
                <Printer className="w-4 h-4" />
                <span>রসিদ প্রিন্ট করুন</span>
              </button>
              <button
                onClick={() => {
                  setSubmittedEntry(null);
                  setFormData({
                    nameBn: '',
                    nameEn: '',
                    fatherName: '',
                    motherName: '',
                    classOrYear: 'একাদশ শ্রেণি (এইচএসসি)',
                    department: 'বিজ্ঞান',
                    collegeRoll: '',
                    session: '২০২৬-২৭',
                    phone: '',
                    email: '',
                    bloodGroup: 'B+',
                    presentAddress: '',
                    permanentAddress: '',
                    hobbiesOrInterests: 'বই পড়া, সমাজসেবা',
                  });
                }}
                className="btn btn-outline text-sm sm:text-base py-2.5 px-5 cursor-pointer font-bold"
              >
                নতুন ফরম পূরণ করুন
              </button>
            </div>
          </div>
        ) : (
          /* Form Entry */
          <div className="max-w-3xl mx-auto bg-white border border-[#dcd4c0] p-6 sm:p-10 rounded-sm shadow-xs">
            <div className="mb-6 p-4 sm:p-5 bg-[#faf7f0] border-l-4 border-[#c89b3c] text-sm sm:text-base text-[#3a463f]">
              <p className="font-bold text-[#12432f] text-base sm:text-lg mb-1.5">
                {t('supporter_welcome_title', 'সম্মানিত শিক্ষার্থী ভাই,')}
              </p>
              <p className="leading-relaxed">
                {t('supporter_welcome_desc', 'সান্তাহার সরকারি কলেজ ছাত্রশিবিরের সুশৃঙ্খল কাফেলায় আপনাকে স্বাগতম। সৎ, দক্ষ ও দেশপ্রেমিক নাগরিক হিসেবে নিজেকে গড়ে তুলতে নিচের তথ্যগুলো দিয়ে সমর্থক ফরমটি সম্পন্ন করুন।')}
              </p>
            </div>

            {errorMessage && (
              <div className="mb-6 p-3.5 bg-red-50 border border-red-200 text-red-700 text-sm sm:text-base font-medium rounded flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 flex-none" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Row 1: Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_name_label', 'শিক্ষার্থীর পূর্ণ নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.nameBn}
                    onChange={(e) => setFormData({ ...formData, nameBn: e.target.value })}
                    placeholder="উদা: মুহাম্মদ আরিফুল ইসলাম"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_name_en_label', 'Full Name (in English)')}
                  </label>
                  <input
                    type="text"
                    value={formData.nameEn}
                    onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                    placeholder="e.g. Md. Ariful Islam"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              {/* Row 2: Parents */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_father_label', 'পিতার নাম *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    placeholder="পিতার নাম লিখুন"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_mother_label', 'মাতার নাম')}
                  </label>
                  <input
                    type="text"
                    value={formData.motherName}
                    onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                    placeholder="মাতার নাম লিখুন"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              {/* Row 3: Class & Dept */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_class_label', 'শ্রেণি / বর্ষ *')}
                  </label>
                  <select
                    value={formData.classOrYear}
                    onChange={(e) => setFormData({ ...formData, classOrYear: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800 bg-white"
                  >
                    {classOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_dept_label', 'বিভাগ / অনুষদ *')}
                  </label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800 bg-white"
                  >
                    {deptOptions.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 4: Roll, Session, Blood */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_roll_label', 'কলেজ রোল নম্বর *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.collegeRoll}
                    onChange={(e) => setFormData({ ...formData, collegeRoll: e.target.value })}
                    placeholder="উদা: ১০৪৫"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_session_label', 'শিক্ষাবর্ষ (সেশন)')}
                  </label>
                  <input
                    type="text"
                    value={formData.session}
                    onChange={(e) => setFormData({ ...formData, session: e.target.value })}
                    placeholder="উদা: ২০২৬-২৭"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_blood_label', 'রক্তের গ্রুপ')}
                  </label>
                  <select
                    value={formData.bloodGroup}
                    onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800 bg-white"
                  >
                    {bloodGroups.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 5: Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_phone_label', 'সক্রিয় মোবাইল নম্বর *')}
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
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_email_label', 'ইমেইল ঠিকানা (ঐচ্ছিক)')}
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="example@mail.com"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              {/* Row 6: Addresses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_present_addr_label', 'বর্তমান ঠিকানা (মেস / বাসা) *')}
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={formData.presentAddress}
                    onChange={(e) => setFormData({ ...formData, presentAddress: e.target.value })}
                    placeholder="সান্তাহার / আদমদীঘির অবস্থান..."
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('supporter_perm_addr_label', 'স্থায়ী ঠিকানা (গ্রাম, ডাকঘর, থানা, জেলা)')}
                  </label>
                  <textarea
                    rows={2}
                    value={formData.permanentAddress}
                    onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })}
                    placeholder="স্থায়ী ঠিকানা লিখুন..."
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>
              </div>

              {/* Row 7: Hobbies */}
              <div>
                <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                  {t('supporter_hobbies_label', 'আগ্রহের ক্ষেত্র বা শখ (বই পড়া, বক্তৃতা, আইটি, সমাজসেবা ইত্যাদি)')}
                </label>
                <input
                  type="text"
                  value={formData.hobbiesOrInterests}
                  onChange={(e) => setFormData({ ...formData, hobbiesOrInterests: e.target.value })}
                  placeholder="আপনার আগ্রহের বিষয়গুলো লিখুন..."
                  className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div className="pt-4 border-t border-[#dcd4c0] flex items-center justify-between">
                <span className="text-xs sm:text-sm text-gray-500 font-medium">
                  {t('supporter_required_note', '* চিহ্নিত ফিল্ডগুলো পূরণ করা আবশ্যক')}
                </span>
                <button
                  type="submit"
                  className="btn btn-gold text-sm sm:text-base py-2.5 px-7 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 mr-1" />
                  <span>{t('supporter_submit_btn', 'ফরম জমা দিন')}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
