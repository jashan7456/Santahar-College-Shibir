import React, { useState } from 'react';
import { CustomForm, FormResponse } from '../types';
import { submitCustomFormResponse, getEmbedVideoUrl } from '../utils/storage';
import { useLanguage } from '../i18n/LanguageContext';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Video,
  FileText,
  Share2,
  ArrowLeft,
  Send,
  RotateCcw,
  Sparkles,
  Link2,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';

interface CustomFormPageProps {
  forms: CustomForm[];
  activeFormId?: string | null;
  onNavigateHome: () => void;
  onSelectForm?: (formId: string) => void;
}

export const CustomFormPage: React.FC<CustomFormPageProps> = ({
  forms,
  activeFormId,
  onNavigateHome,
  onSelectForm,
}) => {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(
    activeFormId || (forms.length > 0 ? forms[0].id : null)
  );
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedResponse, setSubmittedResponse] = useState<FormResponse | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Find active form
  const currentForm = forms.find((f) => f.id === selectedId) || forms[0];

  const handleInputChange = (fieldId: string, value: any) => {
    setFormData((prev) => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId]) {
      setErrors((prev) => {
        const updated = { ...prev };
        delete updated[fieldId];
        return updated;
      });
    }
  };

  const handleCheckboxChange = (fieldId: string, option: string, checked: boolean) => {
    const currentList: string[] = formData[fieldId] || [];
    let updatedList: string[];
    if (checked) {
      updatedList = [...currentList, option];
    } else {
      updatedList = currentList.filter((item) => item !== option);
    }
    handleInputChange(fieldId, updatedList);
  };

  const validateForm = (): boolean => {
    if (!currentForm) return false;
    const newErrors: Record<string, string> = {};

    currentForm.fields.forEach((field) => {
      const val = formData[field.id];
      if (field.required) {
        if (field.type === 'checkbox') {
          if (!val || (Array.isArray(val) && val.length === 0)) {
            newErrors[field.id] = 'কমপক্ষে একটি অপশন নির্বাচন করা আবশ্যক';
          }
        } else if (val === undefined || val === null || String(val).trim() === '') {
          newErrors[field.id] = 'এই তথ্যটি প্রদান করা বাধ্যতামূলক';
        }
      }

      // Email format check
      if (field.type === 'email' && val && String(val).trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(String(val).trim())) {
          newErrors[field.id] = 'অনুগ্রহ করে সঠিক ইমেইল ঠিকানা প্রদান করুন';
        }
      }

      // Phone length check
      if (field.type === 'phone' && val && String(val).trim()) {
        if (String(val).replace(/\D/g, '').length < 10) {
          newErrors[field.id] = 'অনুগ্রহ করে ন্যূনতম ১০-১১ ডিজিটের সঠিক ফোন নম্বর দিন';
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentForm) return;

    if (currentForm.status === 'closed') {
      alert('দুঃখিত, এই ফরমটির সময়সীমা সমাপ্ত হয়েছে।');
      return;
    }

    if (!validateForm()) {
      // Scroll to first error
      const firstErrorKey = Object.keys(errors)[0];
      if (firstErrorKey) {
        const element = document.getElementById(`field-card-${firstErrorKey}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const newResponse = submitCustomFormResponse(
        currentForm.id,
        currentForm.title,
        formData
      );
      setSubmittedResponse(newResponse);
      setIsSubmitting(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 600);
  };

  const handleResetForm = () => {
    setFormData({});
    setErrors({});
    setSubmittedResponse(null);
  };

  const handleCopyLink = () => {
    const url = window.location.origin + window.location.pathname + '#form-' + currentForm.id;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (!currentForm) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 text-center">
        <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-800 mb-2">কোনো সক্রিয় ফরম পাওয়া যায়নি</h2>
        <p className="text-sm text-gray-500 mb-6">
          অ্যাডমিন প্যানেল থেকে নতুন ইভেন্ট বা কাস্টম ফরম তৈরি করা হলে এখানে প্রদর্শিত হবে।
        </p>
        <button onClick={onNavigateHome} className="btn btn-primary text-sm px-6 py-2.5">
          হোমপেজে ফিরে যান
        </button>
      </div>
    );
  }

  const embedVideoUrl = getEmbedVideoUrl(currentForm.eventVideoUrl);

  return (
    <div className="bg-[#f0f4f2] min-h-screen py-8 px-3 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Navigation & Form Switcher */}
        <div className="flex items-center justify-between gap-2 flex-wrap pb-1">
          <button
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#12432f] hover:text-[#0b291d] bg-white px-3 py-1.5 rounded-full border border-[#dcd4c0] shadow-2xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('back_to_home', 'হোমপেজে ফিরে যান')}</span>
          </button>

          {forms.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-600 hidden sm:inline">অন্যান্য ফরম:</span>
              <select
                value={selectedId || ''}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setSubmittedResponse(null);
                  setFormData({});
                  setErrors({});
                  if (onSelectForm) onSelectForm(e.target.value);
                }}
                className="text-xs font-semibold bg-white border border-[#dcd4c0] rounded-full px-3 py-1.5 text-gray-800 shadow-2xs focus:outline-none focus:border-[#12432f]"
              >
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-700 bg-white px-3 py-1.5 rounded-full border border-gray-300 hover:bg-gray-50 shadow-2xs"
            title="ফরমের লিংক কপি করুন"
          >
            <Share2 className="w-3.5 h-3.5 text-gray-500" />
            <span>{copiedLink ? 'লিংক কপি হয়েছে!' : 'শেয়ার লিংক'}</span>
          </button>
        </div>

        {/* Submitted Success Card (Google Forms style) */}
        {submittedResponse ? (
          <div className="bg-white rounded-lg border border-[#dcd4c0] shadow-sm overflow-hidden animate-fadeIn">
            {/* Top Accent Strip */}
            <div className="h-2.5 bg-linear-to-r from-[#12432f] via-[#1a5a3d] to-[#c89b3c]" />

            <div className="p-8 sm:p-12 text-center space-y-6">
              <div className="w-16 h-16 bg-emerald-100 text-[#12432f] rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-50">
                <CheckCircle2 className="w-10 h-10 text-emerald-600" />
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#12432f] mb-2 font-display">
                  প্রতিক্রিয়া সফলভাবে জমা নেওয়া হয়েছে!
                </h2>
                <p className="text-sm sm:text-base text-gray-700 max-w-xl mx-auto leading-relaxed">
                  {currentForm.successMessage ||
                    'আপনার আবেদনটি সফলভাবে গৃহীত হয়েছে! সংশ্লিষ্ট টিম আপনার তথ্যাদি যাচাই করে শীঘ্রই পরবর্তী নির্দেশনা প্রদান করবে। জাযাকাল্লাহু খাইরান।'}
                </p>
              </div>

              <div className="bg-amber-50/60 border border-amber-200/80 rounded-lg p-4 max-w-md mx-auto text-left text-xs space-y-1 text-gray-700">
                <div className="font-bold text-[#12432f]">জমাকৃত ফরমের সারসংক্ষেপ:</div>
                <div>• ফরম: <span className="font-semibold">{currentForm.title}</span></div>
                <div>• সময়: <span className="font-semibold">{submittedResponse.submittedAt}</span></div>
                <div>• ট্র্যাকিং আইডি: <span className="font-mono text-emerald-800">{submittedResponse.id}</span></div>
              </div>

              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="btn btn-gold text-xs sm:text-sm py-2.5 px-6 flex items-center justify-center gap-2 w-full sm:w-auto"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>আরেকটি প্রতিক্রিয়া জমা দিন</span>
                </button>
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="btn btn-primary text-xs sm:text-sm py-2.5 px-6 flex items-center justify-center gap-2 w-full sm:w-auto"
                >
                  <span>ওয়েবসাইট হোমপেজে যান</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Top Form Header Card (Google Forms Style) */}
            <div className="bg-white rounded-lg border border-[#dcd4c0] shadow-xs overflow-hidden">
              {/* Top Accent Strip */}
              <div className="h-3 bg-linear-to-r from-[#12432f] via-[#1a5a3d] to-[#c89b3c]" />

              {/* Cover Photo / Event Poster (if provided) */}
              {currentForm.coverPhotoUrl && (
                <div className="relative w-full max-h-72 overflow-hidden bg-gray-900">
                  <img
                    src={currentForm.coverPhotoUrl}
                    alt={currentForm.title}
                    className="w-full h-48 sm:h-64 object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                </div>
              )}

              <div className="p-6 sm:p-8 space-y-4">
                {/* Meta Badges */}
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {currentForm.category && (
                    <span className="px-2.5 py-1 bg-emerald-100 text-[#12432f] font-bold rounded-full">
                      {currentForm.category}
                    </span>
                  )}
                  {currentForm.deadline && (
                    <span className="px-2.5 py-1 bg-amber-100 text-amber-900 font-semibold rounded-full flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-700" />
                      <span>শেষ সময়: {currentForm.deadline}</span>
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-1 rounded-full font-bold flex items-center gap-1 ${
                      currentForm.status === 'active'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                        : 'bg-red-50 text-red-800 border border-red-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        currentForm.status === 'active' ? 'bg-emerald-600 animate-pulse' : 'bg-red-600'
                      }`}
                    />
                    <span>{currentForm.status === 'active' ? 'রেজিস্ট্রেশন সচল' : 'রেজিস্ট্রেশন বন্ধ'}</span>
                  </span>
                </div>

                {/* Form Title & Description */}
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-[#12432f] font-display leading-snug">
                    {currentForm.title}
                  </h1>
                  <p className="text-sm sm:text-base text-gray-700 mt-3 whitespace-pre-line leading-relaxed">
                    {currentForm.description}
                  </p>
                </div>

                {/* Embedded Video Player (if video URL provided) */}
                {embedVideoUrl && (
                  <div className="pt-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#12432f] mb-2">
                      <Video className="w-4 h-4 text-[#c89b3c]" />
                      <span>ইভেন্ট প্রোমো / দিকনির্দেশনামূলক ভিডিও:</span>
                    </div>
                    <div className="relative aspect-video rounded-lg overflow-hidden border border-gray-300 bg-black shadow-inner">
                      <iframe
                        src={embedVideoUrl}
                        title="Event Promo Video"
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}

                {/* Required notice banner */}
                <div className="pt-3 border-t border-gray-200 flex items-center justify-between text-xs text-red-600 font-medium">
                  <span>* চিহ্নিত প্রশ্নগুলোর উত্তর প্রদান আবশ্যক</span>
                  <span className="text-gray-400 text-[11px]">Google Forms Style Custom Form</span>
                </div>
              </div>
            </div>

            {/* Individual Question Cards */}
            {currentForm.fields.map((field, idx) => {
              const fieldError = errors[field.id];
              const value = formData[field.id] || '';

              return (
                <div
                  key={field.id}
                  id={`field-card-${field.id}`}
                  className={`bg-white rounded-lg border p-5 sm:p-6 transition-all shadow-2xs ${
                    fieldError
                      ? 'border-red-400 ring-2 ring-red-100'
                      : 'border-[#dcd4c0] hover:border-[#12432f]/40'
                  }`}
                >
                  {/* Field Label & Required Asterisk */}
                  <div className="mb-2">
                    <label className="block text-sm sm:text-base font-bold text-gray-900 leading-snug">
                      <span className="text-gray-500 font-mono text-xs mr-1.5">Q{idx + 1}.</span>
                      {field.label}
                      {field.required && <span className="text-red-600 font-bold ml-1">*</span>}
                    </label>

                    {field.helpText && (
                      <p className="text-xs text-gray-500 mt-1 leading-normal">{field.helpText}</p>
                    )}

                    {/* Question image attachment if provided */}
                    {field.fieldPhotoUrl && (
                      <div className="mt-2.5 max-w-sm rounded overflow-hidden border border-gray-200">
                        <img
                          src={field.fieldPhotoUrl}
                          alt={field.label}
                          className="w-full h-auto max-h-48 object-cover"
                        />
                      </div>
                    )}
                  </div>

                  {/* Input Rendering Based on Type */}
                  <div className="mt-3">
                    {/* Short Text */}
                    {field.type === 'text' && (
                      <input
                        type="text"
                        placeholder={field.placeholder || 'আপনার উত্তর লিখুন...'}
                        value={value}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        className="w-full px-3.5 py-2.5 border-b-2 border-gray-300 focus:border-[#12432f] bg-gray-50/50 hover:bg-gray-50 focus:bg-white text-sm rounded-t transition-colors outline-none"
                      />
                    )}

                    {/* Paragraph / Textarea */}
                    {field.type === 'textarea' && (
                      <textarea
                        rows={3}
                        placeholder={field.placeholder || 'আপনার বিস্তারিত উত্তর লিখুন...'}
                        value={value}
                        onChange={(e) => handleInputChange(field.id, e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-gray-300 focus:border-[#12432f] bg-gray-50/50 hover:bg-gray-50 focus:bg-white text-sm rounded-md transition-colors outline-none resize-y"
                      />
                    )}

                    {/* Phone Number */}
                    {field.type === 'phone' && (
                      <div className="relative max-w-md">
                        <input
                          type="tel"
                          placeholder={field.placeholder || '017XXXXXXXX'}
                          value={value}
                          onChange={(e) => handleInputChange(field.id, e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-gray-300 focus:border-[#12432f] bg-gray-50/50 hover:bg-gray-50 focus:bg-white text-sm rounded-md transition-colors outline-none font-medium"
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-gray-400 font-mono">
                          মোবাইল
                        </span>
                      </div>
                    )}

                    {/* Email */}
                    {field.type === 'email' && (
                      <div className="relative max-w-md">
                        <input
                          type="email"
                          placeholder={field.placeholder || 'example@gmail.com'}
                          value={value}
                          onChange={(e) => handleInputChange(field.id, e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-gray-300 focus:border-[#12432f] bg-gray-50/50 hover:bg-gray-50 focus:bg-white text-sm rounded-md transition-colors outline-none"
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-gray-400 font-mono">
                          ইমেইল
                        </span>
                      </div>
                    )}

                    {/* Number */}
                    {field.type === 'number' && (
                      <div className="max-w-xs">
                        <input
                          type="number"
                          placeholder={field.placeholder || 'সংখ্যা লিখুন'}
                          value={value}
                          onChange={(e) => handleInputChange(field.id, e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-gray-300 focus:border-[#12432f] bg-gray-50/50 hover:bg-gray-50 focus:bg-white text-sm rounded-md transition-colors outline-none font-medium"
                        />
                      </div>
                    )}

                    {/* Date */}
                    {field.type === 'date' && (
                      <div className="max-w-xs">
                        <input
                          type="date"
                          value={value}
                          onChange={(e) => handleInputChange(field.id, e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-gray-300 focus:border-[#12432f] bg-gray-50/50 hover:bg-gray-50 focus:bg-white text-sm rounded-md transition-colors outline-none font-medium"
                        />
                      </div>
                    )}

                    {/* Radio Options (Single Select) */}
                    {field.type === 'radio' && (
                      <div className="space-y-2 pt-1">
                        {field.options && field.options.length > 0 ? (
                          field.options.map((opt, optIdx) => (
                            <label
                              key={optIdx}
                              className="flex items-center gap-3 p-2.5 rounded-md hover:bg-gray-50 cursor-pointer transition-colors border border-transparent hover:border-gray-200"
                            >
                              <input
                                type="radio"
                                name={field.id}
                                value={opt}
                                checked={value === opt}
                                onChange={() => handleInputChange(field.id, opt)}
                                className="w-4 h-4 text-[#12432f] focus:ring-[#12432f]"
                              />
                              <span className="text-sm text-gray-800 font-medium">{opt}</span>
                            </label>
                          ))
                        ) : (
                          <p className="text-xs text-gray-400">কোনো অপশন যোগ করা হয়নি</p>
                        )}
                      </div>
                    )}

                    {/* Checkbox Options (Multiple Select) */}
                    {field.type === 'checkbox' && (
                      <div className="space-y-2 pt-1">
                        {field.options && field.options.length > 0 ? (
                          field.options.map((opt, optIdx) => {
                            const isChecked =
                              Array.isArray(value) && value.includes(opt);
                            return (
                              <label
                                key={optIdx}
                                className="flex items-center gap-3 p-2.5 rounded-md hover:bg-gray-50 cursor-pointer transition-colors border border-transparent hover:border-gray-200"
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) =>
                                    handleCheckboxChange(field.id, opt, e.target.checked)
                                  }
                                  className="w-4 h-4 text-[#12432f] rounded focus:ring-[#12432f]"
                                />
                                <span className="text-sm text-gray-800 font-medium">{opt}</span>
                              </label>
                            );
                          })
                        ) : (
                          <p className="text-xs text-gray-400">কোনো অপশন যোগ করা হয়নি</p>
                        )}
                      </div>
                    )}

                    {/* Dropdown Select */}
                    {field.type === 'select' && (
                      <div className="max-w-md">
                        <select
                          value={value}
                          onChange={(e) => handleInputChange(field.id, e.target.value)}
                          className="w-full px-3.5 py-2.5 border border-gray-300 focus:border-[#12432f] bg-white text-sm rounded-md transition-colors outline-none"
                        >
                          <option value="">-- নির্বাচন করুন --</option>
                          {field.options?.map((opt, optIdx) => (
                            <option key={optIdx} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Photo / Attachment URL Note */}
                    {field.type === 'photo_note' && (
                      <div className="space-y-2">
                        <div className="relative">
                          <input
                            type="url"
                            placeholder={field.placeholder || 'Google Drive বা ইমেজ লিংক এখানে দিন...'}
                            value={value}
                            onChange={(e) => handleInputChange(field.id, e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-gray-300 focus:border-[#12432f] bg-gray-50/50 hover:bg-gray-50 focus:bg-white text-sm rounded-md transition-colors outline-none"
                          />
                        </div>
                        <p className="text-[11px] text-gray-500 flex items-center gap-1">
                          <Link2 className="w-3 h-3 text-[#c89b3c]" />
                          <span>আপনার ছবি বা ডকুমেন্টের Google Drive / Imgur / ড্রপবক্স পাবলিক ভিউ লিংক দিন</span>
                        </p>
                        {value && (
                          <a
                            href={value}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-emerald-800 font-bold hover:underline"
                          >
                            <span>প্রদত্ত লিংকটি যাচাই করে দেখুন</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Error display */}
                  {fieldError && (
                    <div className="mt-2.5 flex items-center gap-1.5 text-xs text-red-600 font-semibold animate-shake">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldError}</span>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Form Actions Footer */}
            <div className="bg-white rounded-lg border border-[#dcd4c0] p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="submit"
                  disabled={isSubmitting || currentForm.status === 'closed'}
                  className={`btn btn-primary text-sm py-2.5 px-8 flex items-center justify-center gap-2 w-full sm:w-auto ${
                    currentForm.status === 'closed' ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>জমা হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{currentForm.submitButtonText || 'জমা দিন'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-4 py-2.5 text-xs font-semibold text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-md transition-colors"
                >
                  রিসেট করুন
                </button>
              </div>

              <div className="text-right text-[11px] text-gray-400">
                নিরাপদ ও সুরক্ষিত সার্ভার এনক্রিপশন
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
