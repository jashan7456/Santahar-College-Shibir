import React, { useState } from 'react';
import { CustomForm, FormField, FormFieldType, FormResponse, SiteData } from '../types';
import {
  exportFormResponsesAsCsv,
  getEmbedVideoUrl,
  saveSiteData,
} from '../utils/storage';
import {
  Plus,
  Trash2,
  Edit3,
  Copy,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  ExternalLink,
  Eye,
  Video,
  Image as ImageIcon,
  HelpCircle,
  FileText,
  Calendar,
  Layers,
  Sparkles,
  Download,
  Filter,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';

interface AdminFormsManagerProps {
  data: SiteData;
  onDataChange: (updated: SiteData) => void;
  onPreviewForm?: (formId: string) => void;
}

export const AdminFormsManager: React.FC<AdminFormsManagerProps> = ({
  data,
  onDataChange,
  onPreviewForm,
}) => {
  const [subTab, setSubTab] = useState<'list' | 'builder' | 'responses'>('list');
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [selectedResponseFormId, setSelectedResponseFormId] = useState<string>('all');
  const [viewingResponse, setViewingResponse] = useState<FormResponse | null>(null);

  // Form Builder state
  const [builderForm, setBuilderForm] = useState<Partial<CustomForm>>({
    title: '',
    description: '',
    category: 'ইভেন্ট রেজিস্ট্রেশন',
    coverPhotoUrl: '',
    eventVideoUrl: '',
    deadline: '',
    status: 'active',
    submitButtonText: 'জমা দিন',
    successMessage:
      'আপনার আবেদনটি সফলভাবে গৃহীত হয়েছে! সংশ্লিষ্ট টিম আপনার তথ্যাদি যাচাই করে শীঘ্রই পরবর্তী নির্দেশনা প্রদান করবে। জাযাকাল্লাহু খাইরান।',
    fields: [
      {
        id: 'f_1',
        label: 'আপনার পূর্ণ নাম',
        type: 'text',
        required: true,
        placeholder: 'নাম লিখুন',
      },
      {
        id: 'f_2',
        label: 'মোবাইল / হোয়াটসঅ্যাপ নম্বর',
        type: 'phone',
        required: true,
        placeholder: '017XXXXXXXX',
      },
    ],
  });

  const customForms: CustomForm[] = data.customForms || [];
  const formResponses: FormResponse[] = data.formResponses || [];

  // ----------------- Builder Helpers -----------------
  const handleStartCreateNew = () => {
    setEditingFormId(null);
    setBuilderForm({
      title: '',
      description: '',
      category: 'ইভেন্ট রেজিস্ট্রেশন',
      coverPhotoUrl: '',
      eventVideoUrl: '',
      deadline: '',
      status: 'active',
      submitButtonText: 'জমা দিন',
      successMessage:
        'আপনার আবেদনটি সফলভাবে গৃহীত হয়েছে! সংশ্লিষ্ট টিম আপনার তথ্যাদি যাচাই করে শীঘ্রই পরবর্তী নির্দেশনা প্রদান করবে। জাযাকাল্লাহু খাইরান।',
      fields: [
        {
          id: 'field_' + Date.now() + '_1',
          label: 'আপনার পূর্ণ নাম',
          type: 'text',
          required: true,
          placeholder: 'যেমন: মুহাম্মদ জাহিদুল ইসলাম',
        },
        {
          id: 'field_' + Date.now() + '_2',
          label: 'মোবাইল / হোয়াটসঅ্যাপ নম্বর',
          type: 'phone',
          required: true,
          placeholder: '017XXXXXXXX',
        },
        {
          id: 'field_' + Date.now() + '_3',
          label: 'বর্তমান শ্রেণি বা বিভাগ',
          type: 'select',
          required: true,
          options: ['একাদশ শ্রেণি', 'দ্বাদশ শ্রেণি', 'ডিগ্রি / স্নাতক (পাস)', 'অনার্স / স্নাতক (সম্মান)'],
        },
      ],
    });
    setSubTab('builder');
  };

  const handleStartEdit = (form: CustomForm) => {
    setEditingFormId(form.id);
    setBuilderForm(JSON.parse(JSON.stringify(form)));
    setSubTab('builder');
  };

  const handleDuplicateForm = (form: CustomForm) => {
    const duplicated: CustomForm = {
      ...JSON.parse(JSON.stringify(form)),
      id: 'form-' + Date.now(),
      title: form.title + ' (কপি)',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const updated = {
      ...data,
      customForms: [...customForms, duplicated],
    };
    onDataChange(updated);
    saveSiteData(updated);
  };

  const handleDeleteForm = (id: string) => {
    if (confirm('আপনি কি নিশ্চিত যে এই ফরমটি মুছে ফেলতে চান?')) {
      const updated = {
        ...data,
        customForms: customForms.filter((f) => f.id !== id),
        formResponses: formResponses.filter((r) => r.formId !== id),
      };
      onDataChange(updated);
      saveSiteData(updated);
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!builderForm.title?.trim()) {
      alert('অনুগ্রহ করে ফরমের শিরোনাম প্রদান করুন।');
      return;
    }

    if (!builderForm.fields || builderForm.fields.length === 0) {
      alert('ফরমটিতে কমপক্ষে একটি প্রশ্ন বা ফিল্ড থাকা আবশ্যক।');
      return;
    }

    let updatedForms: CustomForm[];
    if (editingFormId) {
      updatedForms = customForms.map((f) =>
        f.id === editingFormId ? ({ ...f, ...builderForm } as CustomForm) : f
      );
    } else {
      const newForm: CustomForm = {
        id: 'form-' + Date.now(),
        title: builderForm.title.trim(),
        description: builderForm.description?.trim() || '',
        category: builderForm.category || 'ইভেন্ট রেজিস্ট্রেশন',
        coverPhotoUrl: builderForm.coverPhotoUrl?.trim(),
        eventVideoUrl: builderForm.eventVideoUrl?.trim(),
        deadline: builderForm.deadline?.trim(),
        status: builderForm.status || 'active',
        submitButtonText: builderForm.submitButtonText?.trim() || 'জমা দিন',
        successMessage: builderForm.successMessage?.trim(),
        fields: builderForm.fields,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      updatedForms = [...customForms, newForm];
    }

    const updated = { ...data, customForms: updatedForms };
    onDataChange(updated);
    saveSiteData(updated);
    setSubTab('list');
    setEditingFormId(null);
  };

  // ----------------- Field Manipulation -----------------
  const handleAddField = () => {
    const newField: FormField = {
      id: 'f_' + Date.now(),
      label: 'নতুন প্রশ্ন বা তথ্যের শিরোনাম',
      type: 'text',
      required: true,
      placeholder: 'উত্তর লিখুন',
    };
    setBuilderForm((prev) => ({
      ...prev,
      fields: [...(prev.fields || []), newField],
    }));
  };

  const handleUpdateField = (index: number, updates: Partial<FormField>) => {
    const updatedFields = [...(builderForm.fields || [])];
    updatedFields[index] = { ...updatedFields[index], ...updates };
    setBuilderForm((prev) => ({ ...prev, fields: updatedFields }));
  };

  const handleDeleteField = (index: number) => {
    if ((builderForm.fields || []).length <= 1) {
      alert('কমপক্ষে একটি প্রশ্ন বা ফিল্ড থাকা আবশ্যক।');
      return;
    }
    const updatedFields = (builderForm.fields || []).filter((_, i) => i !== index);
    setBuilderForm((prev) => ({ ...prev, fields: updatedFields }));
  };

  const handleMoveField = (index: number, direction: 'up' | 'down') => {
    const fields = [...(builderForm.fields || [])];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= fields.length) return;
    const temp = fields[index];
    fields[index] = fields[targetIndex];
    fields[targetIndex] = temp;
    setBuilderForm((prev) => ({ ...prev, fields }));
  };

  const handleAddOption = (fieldIndex: number) => {
    const field = (builderForm.fields || [])[fieldIndex];
    const currentOptions = field.options || [];
    const newOption = `বিকল্প ${currentOptions.length + 1}`;
    handleUpdateField(fieldIndex, { options: [...currentOptions, newOption] });
  };

  const handleUpdateOption = (fieldIndex: number, optIndex: number, val: string) => {
    const field = (builderForm.fields || [])[fieldIndex];
    const currentOptions = [...(field.options || [])];
    currentOptions[optIndex] = val;
    handleUpdateField(fieldIndex, { options: currentOptions });
  };

  const handleDeleteOption = (fieldIndex: number, optIndex: number) => {
    const field = (builderForm.fields || [])[fieldIndex];
    const currentOptions = (field.options || []).filter((_, i) => i !== optIndex);
    handleUpdateField(fieldIndex, { options: currentOptions });
  };

  // ----------------- Response Handlers -----------------
  const filteredResponses =
    selectedResponseFormId === 'all'
      ? formResponses
      : formResponses.filter((r) => r.formId === selectedResponseFormId);

  const handleExportCsv = () => {
    const targetForm = customForms.find((f) => f.id === selectedResponseFormId) || customForms[0];
    if (!targetForm) {
      alert('কোনো ফরম পাওয়া যায়নি');
      return;
    }
    const responses = formResponses.filter((r) => r.formId === targetForm.id);
    exportFormResponsesAsCsv(targetForm.title, targetForm.fields, responses);
  };

  const handleDeleteResponse = (id: string) => {
    if (confirm('আপনি কি নিশ্চিত যে এই আবেদনটি মুছে ফেলতে চান?')) {
      const updated = {
        ...data,
        formResponses: formResponses.filter((r) => r.id !== id),
      };
      onDataChange(updated);
      saveSiteData(updated);
      if (viewingResponse?.id === id) setViewingResponse(null);
    }
  };

  const handleUpdateResponseStatus = (id: string, newStatus: FormResponse['status']) => {
    const updated = {
      ...data,
      formResponses: formResponses.map((r) => (r.id === id ? { ...r, status: newStatus } : r)),
    };
    onDataChange(updated);
    saveSiteData(updated);
    if (viewingResponse?.id === id) {
      setViewingResponse({ ...viewingResponse, status: newStatus });
    }
  };

  const videoEmbedPreview = getEmbedVideoUrl(builderForm.eventVideoUrl);

  return (
    <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm space-y-6 shadow-xs">
      {/* Header & Subtabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#dcd4c0] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-emerald-100/70 text-[#12432f] rounded-sm">
            <FileSpreadsheet className="w-6 h-6 text-[#c89b3c]" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#12432f]">
              ইভেন্ট ও কাস্টম ফরম নির্মাতা (Google Forms Builder)
            </h3>
            <p className="text-xs text-gray-500">
              যেকোনো ইভেন্ট, সেমিনার বা কুইজের জন্য কাস্টম ফরম তৈরি, ছবি-ভিডিও সংযোগ ও জমা পড়া রেসপন্স ডাউনলোড
            </p>
          </div>
        </div>

        {/* Sub-nav Buttons */}
        <div className="flex items-center gap-1.5 bg-gray-100 p-1 rounded border border-gray-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubTab('list')}
            className={`px-3 py-1.5 rounded transition-all flex items-center gap-1.5 ${
              subTab === 'list'
                ? 'bg-[#12432f] text-white shadow-2xs'
                : 'text-gray-700 hover:bg-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>ফরম তালিকা ({customForms.length})</span>
          </button>
          <button
            type="button"
            onClick={handleStartCreateNew}
            className={`px-3 py-1.5 rounded transition-all flex items-center gap-1.5 ${
              subTab === 'builder' && !editingFormId
                ? 'bg-[#12432f] text-white shadow-2xs'
                : 'text-gray-700 hover:bg-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ নতুন ফরম তৈরি</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('responses')}
            className={`px-3 py-1.5 rounded transition-all flex items-center gap-1.5 ${
              subTab === 'responses'
                ? 'bg-[#12432f] text-white shadow-2xs'
                : 'text-gray-700 hover:bg-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>জমা পড়া রেসপন্স ({formResponses.length})</span>
          </button>
        </div>
      </div>

      {/* ================= 1. SUBTAB: FORMS LIST ================= */}
      {subTab === 'list' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600">
              মোট নির্মিত ফরম: {customForms.length} টি
            </span>
            <button
              type="button"
              onClick={handleStartCreateNew}
              className="btn btn-gold text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন কাস্টম ফরম তৈরি করুন</span>
            </button>
          </div>

          {customForms.length === 0 ? (
            <div className="p-12 text-center border-2 border-dashed border-gray-300 rounded-lg bg-gray-50/50">
              <FileSpreadsheet className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <h4 className="text-base font-bold text-gray-700 mb-1">কোনো কাস্টম ফরম নেই</h4>
              <p className="text-xs text-gray-500 mb-4">
                যেকোনো আয়োজন, রেজিস্ট্রেশন বা কুইজের জন্য একটি নতুন ফরম তৈরি করুন
              </p>
              <button
                type="button"
                onClick={handleStartCreateNew}
                className="btn btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>প্রথম ফরম তৈরি করুন</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customForms.map((form) => {
                const count = formResponses.filter((r) => r.formId === form.id).length;
                return (
                  <div
                    key={form.id}
                    className="border border-[#dcd4c0] rounded-sm bg-white hover:border-[#12432f]/50 transition-all p-4 flex flex-col justify-between space-y-3 shadow-2xs"
                  >
                    <div>
                      {/* Banner thumbnail if provided */}
                      {form.coverPhotoUrl && (
                        <div className="h-28 w-full rounded overflow-hidden mb-3 bg-gray-100">
                          <img
                            src={form.coverPhotoUrl}
                            alt={form.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-2 flex-wrap mb-1.5">
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-[#12432f]">
                          {form.category || 'ইভেন্ট'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            form.status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                              : 'bg-red-50 text-red-800 border border-red-300'
                          }`}
                        >
                          {form.status === 'active' ? '🟢 সচল' : '🔴 বন্ধ'}
                        </span>
                        {form.eventVideoUrl && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-100 text-red-700 flex items-center gap-1">
                            <Video className="w-2.5 h-2.5" />
                            <span>ভিডিও যুক্ত</span>
                          </span>
                        )}
                      </div>

                      <h4 className="text-base font-bold text-[#12432f] line-clamp-2 leading-snug">
                        {form.title}
                      </h4>
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-normal">
                        {form.description}
                      </p>

                      <div className="flex items-center gap-3 text-[11px] text-gray-500 mt-2.5 pt-2 border-t border-gray-100">
                        <span>প্রশ্ন সংখ্যা: {form.fields?.length || 0} টি</span>
                        <span>•</span>
                        <span>জমা পড়েছে: <strong className="text-emerald-800">{count} টি</strong> আবেদন</span>
                        {form.deadline && (
                          <>
                            <span>•</span>
                            <span>মেয়াদ: {form.deadline}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedResponseFormId(form.id);
                            setSubTab('responses');
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-[#12432f] hover:bg-emerald-100 rounded border border-emerald-200 transition-colors flex items-center gap-1"
                          title="রেসপন্স দেখুন"
                        >
                          <FileText className="w-3 h-3 text-[#c89b3c]" />
                          <span>রেসপন্স ({count})</span>
                        </button>

                        {onPreviewForm && (
                          <button
                            type="button"
                            onClick={() => onPreviewForm(form.id)}
                            className="px-2 py-1 text-xs text-gray-600 hover:text-emerald-800 hover:bg-gray-100 rounded transition-colors flex items-center gap-1"
                            title="লাইভ ফরম দেখুন"
                          >
                            <Eye className="w-3 h-3" />
                            <span>প্রিভিউ</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDuplicateForm(form)}
                          className="p-1.5 text-gray-500 hover:text-emerald-800 hover:bg-gray-100 rounded transition-colors"
                          title="ফরমটির কপি বানান"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(form)}
                          className="px-2.5 py-1 text-xs font-semibold border border-gray-300 hover:bg-gray-100 rounded text-gray-700 flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-gray-500" />
                          <span>এডিট</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteForm(form.id)}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= 2. SUBTAB: GOOGLE FORMS BUILDER ================= */}
      {subTab === 'builder' && (
        <form onSubmit={handleSaveForm} className="space-y-6 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-[#dcd4c0] pb-3">
            <h4 className="text-base font-bold text-[#12432f] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#c89b3c]" />
              <span>
                {editingFormId ? 'ইভেন্ট ফরম সম্পাদনা করুন' : 'নতুন ইভেন্ট / কাস্টম ফরম তৈরি'}
              </span>
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('list')}
                className="px-3 py-1.5 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-100"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="btn btn-primary text-xs py-2 px-5 flex items-center gap-1.5 shadow-2xs"
              >
                <Check className="w-4 h-4" />
                <span>{editingFormId ? 'আপডেট সংরক্ষণ করুন' : 'ফরমটি প্রকাশ করুন'}</span>
              </button>
            </div>
          </div>

          {/* Form Header Card */}
          <div className="bg-[#faf7f0] border-2 border-[#c89b3c]/60 p-5 rounded-sm space-y-4">
            <div className="text-xs font-bold text-[#12432f] uppercase tracking-wider flex items-center gap-1.5">
              <span>১. ফরমের শিরোনাম, ছবি, ভিডিও ও সার্বিক বিবরণ</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  ফরমের শিরোনাম (Title) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: সীরাত কুইজ প্রতিযোগিতা ২০২৬ — অনলাইন রেজিস্ট্রেশন"
                  value={builderForm.title || ''}
                  onChange={(e) => setBuilderForm({ ...builderForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white font-bold text-gray-900 focus:outline-none focus:border-[#12432f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  ক্যাটাগরি / বিভাগ
                </label>
                <input
                  type="text"
                  placeholder="যেমন: ইভেন্ট, সেমিনার, কুইজ"
                  value={builderForm.category || ''}
                  onChange={(e) => setBuilderForm({ ...builderForm, category: e.target.value })}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                বিস্তারিত বিবরণ ও দিকনির্দেশনা (Description)
              </label>
              <textarea
                rows={3}
                placeholder="ইভেন্টের উদ্দেশ্য, স্থান, সময়, যোগ্যতা ও অন্যান্য নিয়মাবলী লিখুন..."
                value={builderForm.description || ''}
                onChange={(e) => setBuilderForm({ ...builderForm, description: e.target.value })}
                className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Cover Photo URL */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#c89b3c]" />
                  <span>কভার ব্যানার / পোস্টার ছবির লিঙ্ক (Photo URL)</span>
                </label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/... অথবা যেকোনো ইমেজ লিংক"
                  value={builderForm.coverPhotoUrl || ''}
                  onChange={(e) =>
                    setBuilderForm({ ...builderForm, coverPhotoUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                />
                {builderForm.coverPhotoUrl && (
                  <div className="mt-2 h-24 w-full rounded overflow-hidden border border-gray-200 bg-gray-100">
                    <img
                      src={builderForm.coverPhotoUrl}
                      alt="Banner Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>

              {/* Event Video URL */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-red-600" />
                  <span>ইভেন্ট প্রোমো ভিডিও লিঙ্ক (YouTube Video URL)</span>
                </label>
                <input
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={builderForm.eventVideoUrl || ''}
                  onChange={(e) =>
                    setBuilderForm({ ...builderForm, eventVideoUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                />
                {videoEmbedPreview && (
                  <div className="mt-2 aspect-video w-full max-w-xs rounded overflow-hidden border border-gray-200 bg-black">
                    <iframe
                      src={videoEmbedPreview}
                      title="Video Preview"
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-200">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  রেজিস্ট্রেশনের শেষ সময় / তারিখ
                </label>
                <input
                  type="text"
                  placeholder="যেমন: ৩০ অক্টোবর, ২০২৬"
                  value={builderForm.deadline || ''}
                  onChange={(e) => setBuilderForm({ ...builderForm, deadline: e.target.value })}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  ফরমের অবস্থা (Status)
                </label>
                <select
                  value={builderForm.status || 'active'}
                  onChange={(e) =>
                    setBuilderForm({
                      ...builderForm,
                      status: e.target.value as 'active' | 'closed' | 'draft',
                    })
                  }
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white font-semibold focus:outline-none focus:border-[#12432f]"
                >
                  <option value="active">🟢 সচল (রেজিস্ট্রেশন চলছে)</option>
                  <option value="closed">🔴 বন্ধ (আবেদন গ্রহণ স্থগিত)</option>
                  <option value="draft">⚪ ড্রাফট (লুকানো)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  সাবমিট বাটনের নাম
                </label>
                <input
                  type="text"
                  placeholder="রেজিস্ট্রেশন নিশ্চিত করুন"
                  value={builderForm.submitButtonText || ''}
                  onChange={(e) =>
                    setBuilderForm({ ...builderForm, submitButtonText: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                সাবমিট পরবর্তী ধন্যবাদ বার্তা (Success Message)
              </label>
              <textarea
                rows={2}
                placeholder="আপনার আবেদনটি সফলভাবে গৃহীত হয়েছে!..."
                value={builderForm.successMessage || ''}
                onChange={(e) =>
                  setBuilderForm({ ...builderForm, successMessage: e.target.value })
                }
                className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
              />
            </div>
          </div>

          {/* Question Fields Builder */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#12432f] uppercase tracking-wider">
                  ২. ফরমের প্রশ্ন ও ফিল্ডসমূহ (Google Forms Questions)
                </h4>
                <p className="text-xs text-gray-500">
                  নিচে প্রশ্ন যোগ করুন, প্রশ্নের ধরন নির্বাচন করুন এবং ক্রম পরিবর্তন করুন
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddField}
                className="btn btn-gold text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ প্রশ্ন যোগ করুন</span>
              </button>
            </div>

            {/* List of question cards */}
            <div className="space-y-3">
              {(builderForm.fields || []).map((field, fIdx) => {
                const isFirst = fIdx === 0;
                const isLast = fIdx === (builderForm.fields || []).length - 1;
                const needsOptions =
                  field.type === 'radio' ||
                  field.type === 'checkbox' ||
                  field.type === 'select';

                return (
                  <div
                    key={field.id}
                    className="p-4 bg-white border border-[#dcd4c0] rounded-sm shadow-2xs hover:border-[#12432f]/40 transition-all space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-[#12432f] font-bold text-xs flex items-center justify-center">
                          {fIdx + 1}
                        </span>
                        <span className="text-xs font-bold text-gray-700">
                          প্রশ্ন নং {fIdx + 1}
                        </span>
                      </div>

                      {/* Reorder and Delete controls */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => handleMoveField(fIdx, 'up')}
                          className={`p-1 rounded ${
                            isFirst
                              ? 'text-gray-300'
                              : 'text-gray-600 hover:bg-gray-100 hover:text-emerald-800'
                          }`}
                          title="উপরে নিন"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => handleMoveField(fIdx, 'down')}
                          className={`p-1 rounded ${
                            isLast
                              ? 'text-gray-300'
                              : 'text-gray-600 hover:bg-gray-100 hover:text-emerald-800'
                          }`}
                          title="নিচে নিন"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteField(fIdx)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded ml-1"
                          title="প্রশ্নটি মুছুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {/* Field Label */}
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          প্রশ্নের শিরোনাম / টাইটেল *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="যেমন: আপনার রক্তের গ্রুপ কি?"
                          value={field.label}
                          onChange={(e) => handleUpdateField(fIdx, { label: e.target.value })}
                          className="w-full px-3 py-1.5 border border-[#dcd4c0] text-sm rounded bg-white font-medium focus:outline-none focus:border-[#12432f]"
                        />
                      </div>

                      {/* Field Type Selector */}
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          প্রশ্নের ধরন (Field Type) *
                        </label>
                        <select
                          value={field.type}
                          onChange={(e) => {
                            const newType = e.target.value as FormFieldType;
                            let options = field.options;
                            if (
                              (newType === 'radio' ||
                                newType === 'checkbox' ||
                                newType === 'select') &&
                              (!options || options.length === 0)
                            ) {
                              options = ['বিকল্প ১', 'বিকল্প ২'];
                            }
                            handleUpdateField(fIdx, { type: newType, options });
                          }}
                          className="w-full px-3 py-1.5 border border-[#dcd4c0] text-xs rounded bg-white font-semibold focus:outline-none focus:border-[#12432f]"
                        >
                          <option value="text">📝 ছোট উত্তর (Short Text)</option>
                          <option value="textarea">📄 অনুচ্ছেদ (Paragraph)</option>
                          <option value="radio">🔘 বহুনির্বাচনী (Multiple Choice - একক)</option>
                          <option value="checkbox">☑️ চেকবক্স (Checkboxes - একাধিক)</option>
                          <option value="select">🔻 ড্রপডাউন তালিকা (Dropdown)</option>
                          <option value="phone">📞 মোবাইল / হোয়াটসঅ্যাপ নম্বর</option>
                          <option value="email">✉️ ইমেইল ঠিকানা</option>
                          <option value="number">🔢 সংখ্যা (Number / Roll)</option>
                          <option value="date">📅 তারিখ নির্বাচন (Date)</option>
                          <option value="photo_note">🖼️ ছবি বা ড্রাইভ লিঙ্ক (Photo / Drive Link)</option>
                        </select>
                      </div>
                    </div>

                    {/* Options manager if Radio, Checkbox, Select */}
                    {needsOptions && (
                      <div className="p-3 bg-amber-50/50 rounded border border-amber-200/70 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#12432f]">
                          <span>বিকল্পসমূহ (Options):</span>
                          <button
                            type="button"
                            onClick={() => handleAddOption(fIdx)}
                            className="text-xs text-emerald-800 font-bold hover:underline flex items-center gap-1"
                          >
                            <Plus className="w-3 h-3" />
                            <span>+ অপশন যোগ করুন</span>
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          {(field.options || []).map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <span className="text-gray-400 text-xs">
                                {field.type === 'radio'
                                  ? '○'
                                  : field.type === 'checkbox'
                                  ? '□'
                                  : `${optIdx + 1}.`}
                              </span>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) =>
                                  handleUpdateOption(fIdx, optIdx, e.target.value)
                                }
                                placeholder={`বিকল্প ${optIdx + 1}`}
                                className="flex-grow px-2.5 py-1 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-[#12432f]"
                              />
                              {(field.options || []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOption(fIdx, optIdx)}
                                  className="text-gray-400 hover:text-red-500 p-1"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Question details: Help text, placeholder, photo, required */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] text-gray-600 mb-0.5">
                          সহায়ক ইঙ্গিত / বিবরণ (Help text)
                        </label>
                        <input
                          type="text"
                          placeholder="যেমন: ইংরেজিতে সঠিক বানানে লিখুন"
                          value={field.helpText || ''}
                          onChange={(e) =>
                            handleUpdateField(fIdx, { helpText: e.target.value })
                          }
                          className="w-full px-2.5 py-1 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-[#12432f]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-gray-600 mb-0.5">
                          প্লেসহোল্ডার টেক্সট (Placeholder)
                        </label>
                        <input
                          type="text"
                          placeholder="যেমন: আপনার উত্তর লিখুন..."
                          value={field.placeholder || ''}
                          onChange={(e) =>
                            handleUpdateField(fIdx, { placeholder: e.target.value })
                          }
                          className="w-full px-2.5 py-1 text-xs border border-gray-300 rounded bg-white focus:outline-none focus:border-[#12432f]"
                        />
                      </div>
                    </div>

                    {/* Bottom row: Question photo & required switch */}
                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-gray-100 flex-wrap">
                      <div className="flex-grow max-w-sm">
                        <input
                          type="url"
                          placeholder="প্রশ্নের সাথে কোনো ছবি যুক্ত করতে চাইলে ইমেজ লিংক দিন..."
                          value={field.fieldPhotoUrl || ''}
                          onChange={(e) =>
                            handleUpdateField(fIdx, { fieldPhotoUrl: e.target.value })
                          }
                          className="w-full px-2.5 py-1 text-[11px] border border-gray-300 rounded bg-white focus:outline-none focus:border-[#12432f]"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`req_${field.id}`}
                          checked={field.required}
                          onChange={(e) =>
                            handleUpdateField(fIdx, { required: e.target.checked })
                          }
                          className="w-3.5 h-3.5 text-[#12432f] rounded focus:ring-[#12432f]"
                        />
                        <label
                          htmlFor={`req_${field.id}`}
                          className="text-xs font-bold text-gray-700 cursor-pointer"
                        >
                          বাধ্যতামূলক (Required *)
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleAddField}
              className="w-full py-3 border-2 border-dashed border-[#12432f]/40 hover:border-[#12432f] rounded-sm text-xs font-bold text-[#12432f] hover:bg-emerald-50/50 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>+ আরেকটি প্রশ্ন বা ফিল্ড যুক্ত করুন</span>
            </button>
          </div>

          {/* Form Bottom Save Actions */}
          <div className="pt-4 border-t border-[#dcd4c0] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setSubTab('list')}
              className="px-4 py-2 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-100"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="btn btn-primary text-xs py-2.5 px-6 flex items-center gap-1.5 shadow-2xs"
            >
              <Check className="w-4 h-4" />
              <span>{editingFormId ? 'আপডেট সংরক্ষণ করুন' : 'ফরমটি প্রকাশ করুন'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ================= 3. SUBTAB: SUBMISSIONS & RESPONSES ================= */}
      {subTab === 'responses' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#faf7f0] p-3 rounded border border-[#dcd4c0]">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#c89b3c]" />
              <span className="text-xs font-bold text-[#12432f]">ফরম বাছাই করুন:</span>
              <select
                value={selectedResponseFormId}
                onChange={(e) => setSelectedResponseFormId(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 text-xs rounded bg-white font-semibold focus:outline-none focus:border-[#12432f]"
              >
                <option value="all">-- সকল ফরমের আবেদন ({formResponses.length}) --</option>
                {customForms.map((f) => {
                  const count = formResponses.filter((r) => r.formId === f.id).length;
                  return (
                    <option key={f.id} value={f.id}>
                      {f.title} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-1.5 bg-[#12432f] text-white text-xs font-semibold rounded hover:bg-[#0b291d] flex items-center gap-1.5 shadow-2xs transition-colors"
                title="এক্সেল বা সিএসভি ফাইলে ডাউনলোড করুন"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV / এক্সেল ডাউনলোড</span>
              </button>
            </div>
          </div>

          {filteredResponses.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-gray-300 rounded bg-gray-50/50">
              <FileText className="w-10 h-10 text-gray-400 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-gray-700">কোনো রেসপন্স জমা পড়েনি</h4>
              <p className="text-xs text-gray-500 mt-1">
                শিক্ষার্থী বা দর্শনার্থীরা অনলাইনে ফরমটি পূরণ করলে সকল তথ্য এখানে দৃশ্যমান হবে।
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#dcd4c0] rounded-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#12432f] text-white font-bold">
                  <tr>
                    <th className="p-3">ক্রম</th>
                    <th className="p-3">তারিখ ও সময়</th>
                    <th className="p-3">ফরমের নাম</th>
                    <th className="p-3">মূল তথ্য (নাম / ফোন)</th>
                    <th className="p-3">স্ট্যাটাস</th>
                    <th className="p-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {filteredResponses.map((resp, idx) => {
                    // Extract common fields (name, phone)
                    const answers = resp.answers || {};
                    const nameKey = Object.keys(answers).find((k) =>
                      k.toLowerCase().includes('name')
                    );
                    const phoneKey = Object.keys(answers).find((k) =>
                      k.toLowerCase().includes('phone')
                    );
                    const nameVal = nameKey ? answers[nameKey] : Object.values(answers)[0];
                    const phoneVal = phoneKey ? answers[phoneKey] : '';

                    return (
                      <tr key={resp.id} className="hover:bg-emerald-50/40 transition-colors">
                        <td className="p-3 font-mono text-gray-500">#{idx + 1}</td>
                        <td className="p-3 text-gray-600 whitespace-nowrap">
                          {resp.submittedAt}
                        </td>
                        <td className="p-3 font-bold text-[#12432f] max-w-[200px] truncate">
                          {resp.formTitle}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-gray-800">{String(nameVal || 'অজ্ঞাত')}</div>
                          {phoneVal && (
                            <div className="text-[11px] text-gray-500 font-mono">{String(phoneVal)}</div>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                              resp.status === 'যাচাইকৃত'
                                ? 'bg-emerald-100 text-emerald-800'
                                : resp.status === 'অনুমোদিত'
                                ? 'bg-blue-100 text-blue-800'
                                : resp.status === 'বাতিল'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {resp.status || 'নতুন'}
                          </span>
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setViewingResponse(resp)}
                            className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-[#12432f] hover:bg-emerald-100 rounded border border-emerald-200 mr-1.5"
                          >
                            বিস্তারিত
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteResponse(resp.id)}
                            className="p-1 text-red-500 hover:bg-red-50 rounded"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Detailed Response Modal */}
          {viewingResponse && (
            <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 backdrop-blur-xs">
              <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-[#dcd4c0] shadow-xl space-y-4 p-6 animate-scaleUp">
                <div className="flex items-center justify-between border-b border-gray-200 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#12432f]">
                      আবেদনের পূর্ণাঙ্গ বিবরণ (Response Details)
                    </h3>
                    <p className="text-xs text-gray-500">
                      ফরম: {viewingResponse.formTitle} • জমা: {viewingResponse.submittedAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingResponse(null)}
                    className="text-gray-400 hover:text-gray-600 text-lg font-bold"
                  >
                    ✕
                  </button>
                </div>

                {/* Status modifier */}
                <div className="flex items-center gap-2 p-2.5 bg-gray-50 rounded border border-gray-200 text-xs">
                  <span className="font-bold text-gray-700">স্ট্যাটাস পরিবর্তন:</span>
                  {(['নতুন', 'যাচাইকৃত', 'অনুমোদিত', 'বাতিল'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleUpdateResponseStatus(viewingResponse.id, st)}
                      className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                        viewingResponse.status === st
                          ? 'bg-[#12432f] text-white shadow-2xs'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                {/* Question and Answer list */}
                <div className="space-y-3 divide-y divide-gray-100">
                  {Object.entries(viewingResponse.answers || {}).map(([fieldId, ansVal], idx) => {
                    // Try to find the field label in the form
                    const targetForm = customForms.find((f) => f.id === viewingResponse.formId);
                    const fieldDef = targetForm?.fields?.find((f) => f.id === fieldId);
                    const label = fieldDef ? fieldDef.label : fieldId;

                    return (
                      <div key={idx} className="pt-2.5">
                        <div className="text-xs font-bold text-gray-600 mb-0.5">
                          {idx + 1}. {label}
                        </div>
                        <div className="text-sm font-semibold text-[#12432f] bg-emerald-50/40 p-2 rounded border border-emerald-100/60 break-words">
                          {Array.isArray(ansVal) ? (
                            <ul className="list-disc list-inside space-y-0.5">
                              {ansVal.map((item, i) => (
                                <li key={i}>{String(item)}</li>
                              ))}
                            </ul>
                          ) : typeof ansVal === 'string' &&
                            (ansVal.startsWith('http://') || ansVal.startsWith('https://')) ? (
                            <a
                              href={ansVal}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-800 underline inline-flex items-center gap-1 font-bold"
                            >
                              <span>{ansVal}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            String(ansVal || '—')
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-gray-200 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setViewingResponse(null)}
                    className="btn btn-primary text-xs py-2 px-5"
                  >
                    বন্ধ করুন
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
