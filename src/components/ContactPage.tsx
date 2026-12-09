import React, { useState } from 'react';
import { SiteData } from '../types';
import { addContactMessage } from '../utils/storage';
import { ArrowLeft, MapPin, Phone, Mail, Globe, Send, CheckCircle, ChevronDown } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface ContactPageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({ data, onNavigate }) => {
  const { t } = useLanguage();
  const [msgForm, setMsgForm] = useState({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: '',
  });

  const [sentSuccess, setSentSuccess] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgForm.name.trim() || !msgForm.phone.trim() || !msgForm.message.trim()) {
      return;
    }
    addContactMessage(msgForm);
    setSentSuccess(true);
    setMsgForm({
      name: '',
      phone: '',
      email: '',
      subject: '',
      message: '',
    });
  };

  const faqs = [
    {
      q: t('faq_1_q', 'সান্তাহার সরকারি কলেজে ছাত্রশিবিরে কীভাবে যুক্ত হওয়া যায়?'),
      a: t('faq_1_a', 'ওয়েবসাইটের "সমর্থক ফরম" পূরণ করে কিংবা কলেজ ক্যাম্পাসে উপস্থিত আমাদের দায়িত্বশীল ভাইদের সাথে সরাসরি কথা বলে প্রাথমিক সমর্থক হিসেবে অন্তর্ভুক্ত হওয়া যায়।'),
    },
    {
      q: t('faq_2_q', 'কলেজের নোটিশ কি নিয়মিত এই ওয়েবসাইটে পাওয়া যাবে?'),
      a: t('faq_2_a', 'হ্যাঁ, সান্তাহার সরকারি কলেজের নোটিশ বোর্ডের যাবতীয় বিজ্ঞপ্তি, পরীক্ষার সময়সূচি ও রুটিন নিয়মিত এখানে হালনাগাদ করা হয়।'),
    },
    {
      q: t('faq_3_q', 'শিক্ষাবৃত্তি বা বই ব্যাংকের সাহায্য কে কে নিতে পারবে?'),
      a: t('faq_3_a', 'সান্তাহার সরকারি কলেজের উচ্চ মাধ্যমিক (একাদশ-দ্বাদশ), ডিগ্রি (পাস) ও অনার্স কোর্সের যেকোনো সাধারণ ও অসচ্ছল শিক্ষার্থী এই সুবিধার জন্য আবেদন করতে পারবেন।'),
    },
    {
      q: t('faq_4_q', 'জরুরি রক্তের প্রয়োজনে কীভাবে যোগাযোগ করব?'),
      a: t('faq_4_a', 'আমাদের যোগাযোগ নম্বরে অথবা কলেজ শাখা অফিসে তাৎক্ষণিক যোগাযোগ করলে আমাদের রক্তদান উইং থেকে রক্তদাতার ব্যবস্থা করা হয়।'),
    },
  ];

  return (
    <div className="py-10">
      <div className="wrap">
        <div className="mb-6">
          <button
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 text-emerald-800 font-semibold hover:text-emerald-950 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('back_to_home', 'হোমে ফিরে যান')}</span>
          </button>
        </div>

        <div className="section-head">
          <div>
            <h1 className="section-title text-2xl sm:text-3xl lg:text-4xl font-bold">
              {t('contact_page_title', 'যোগাযোগ ও পরামর্শ কেন্দ্র')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {data.generalSettings.orgNameBn}, {data.generalSettings.orgBranchBn}
            </p>
          </div>
        </div>

        {/* Contact Info & Message Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          {/* Left: Contact Info & Address */}
          <div className="space-y-6">
            <div className="card-plain bg-white border border-[#dcd4c0] p-6 sm:p-8 rounded-xs">
              <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-5">
                {t('contact_box_title', 'আমাদের শাখা কার্যালয় ও তথ্য যোগাযোগ')}
              </h3>
              <div className="space-y-5 text-base sm:text-[16.5px] text-[#3a463f]">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-900 flex-none mt-0.5">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <strong className="block text-[#12432f] text-base sm:text-lg font-bold">{t('contact_address_label', 'ঠিকানা:')}</strong>
                    <span className="font-medium">{data.generalSettings.contactAddress}</span>
                    <span className="block text-sm text-gray-500 mt-1">
                      পোস্ট: সান্তাহার, উপজেলা: আদমদীঘি, জেলা: বগুড়া
                    </span>
                  </div>
                </div>

                {!data.generalSettings.hideContactPhone && data.generalSettings.contactPhone && (
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-900 flex-none mt-0.5">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <strong className="block text-[#12432f] text-base sm:text-lg font-bold">{t('contact_hotline_label', 'হটলাইন ও হোয়াটসঅ্যাপ:')}</strong>
                      <span className="font-semibold text-emerald-950">{data.generalSettings.contactPhone}</span>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-900 flex-none mt-0.5">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <strong className="block text-[#12432f] text-base sm:text-lg font-bold">{t('contact_email_label', 'অফিশিয়াল ইমেইল:')}</strong>
                    <span className="font-semibold text-emerald-950">{data.generalSettings.contactEmail}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-900 flex-none mt-0.5">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <strong className="block text-[#12432f] text-base sm:text-lg font-bold">{t('contact_website_label', 'অফিশিয়াল ওয়েবসাইট:')}</strong>
                    <span className="text-[#c89b3c] font-bold">https://sgcshibir.bond/</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Campus Google Map Simulation */}
            <div className="bg-[#12432f] text-white p-6 sm:p-7 rounded-sm border-l-4 border-[#c89b3c]">
              <h4 className="font-bold text-amber-300 text-lg sm:text-xl mb-2.5">
                {t('contact_location_title', 'ক্যাম্পাসে আমাদের অবস্থান')}
              </h4>
              <p className="text-sm sm:text-base text-emerald-100 leading-relaxed font-medium">
                {t('contact_location_desc', 'সান্তাহার সরকারি কলেজের প্রশাসনিক ভবনের সন্নিকটে সাধারণ ছাত্র মিলনায়তন ও কলেজ কেন্দ্রীয় লাইব্রেরি চত্বরে আমাদের নিয়মিত ছাত্রসেবা ডেস্ক চালু থাকে।')}
              </p>
            </div>
          </div>

          {/* Right: Message Form */}
          <div className="bg-white border border-[#dcd4c0] p-6 sm:p-8 rounded-sm shadow-xs">
            <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-2">
              {t('contact_form_title', 'পরামর্শ বা অভিযোগ পাঠান')}
            </h3>
            <p className="text-sm sm:text-base text-gray-600 mb-6 font-medium">
              {t('contact_form_sub', 'আপনার মতামত, কলেজের কোনো সমস্যা বা পরামর্শ সরাসরি শাখা দায়িত্বশীলদের জানাতে নিচের ফরমটি ব্যবহার করুন।')}
            </p>

            {sentSuccess ? (
              <div className="p-6 text-center space-y-3 bg-emerald-50 border border-emerald-200 rounded">
                <CheckCircle className="w-12 h-12 text-emerald-700 mx-auto" />
                <h4 className="font-bold text-[#12432f] text-lg">
                  {t('contact_sent_title', 'আপনার বার্তাটি সফলভাবে পাঠানো হয়েছে!')}
                </h4>
                <p className="text-sm text-gray-700">
                  {t('contact_sent_desc', 'ধন্যবাদ। আমাদের শাখা দায়িত্বশীলগণ আপনার বার্তাটি পর্যালোচনা করবেন।')}
                </p>
                <button
                  onClick={() => setSentSuccess(false)}
                  className="btn btn-gold text-sm sm:text-base py-2 px-5 mt-2 cursor-pointer font-bold"
                >
                  আরেকটি বার্তা পাঠান
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                      {t('contact_name_input', 'আপনার নাম *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={msgForm.name}
                      onChange={(e) => setMsgForm({ ...msgForm, name: e.target.value })}
                      placeholder="নাম লিখুন"
                      className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                      {t('contact_phone_input', 'মোবাইল নম্বর *')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={msgForm.phone}
                      onChange={(e) => setMsgForm({ ...msgForm, phone: e.target.value })}
                      placeholder="017XXXXXXXX"
                      className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('contact_subject_input', 'বিষয় *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={msgForm.subject}
                    onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })}
                    placeholder="বার্তার মূল বিষয়"
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>

                <div>
                  <label className="block text-sm sm:text-base font-bold text-gray-800 mb-1.5">
                    {t('contact_message_input', 'বার্তা বা মতামত *')}
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={msgForm.message}
                    onChange={(e) => setMsgForm({ ...msgForm, message: e.target.value })}
                    placeholder="আপনার মতামত বিস্তারিত লিখুন..."
                    className="w-full px-3.5 py-2.5 border border-[#dcd4c0] text-sm sm:text-base rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-gold text-sm sm:text-base py-2.5 px-7 flex items-center gap-2 cursor-pointer font-bold"
                >
                  <Send className="w-4 h-4" />
                  <span>{t('contact_send_btn', 'বার্তা প্রেরণ করুন')}</span>
                </button>
              </form>
            )}
          </div>
        </div>

        {/* FAQs */}
        <div className="card-plain bg-white border border-[#dcd4c0] p-6 sm:p-8 mb-8 rounded-xs">
          <h3 className="text-xl sm:text-2xl font-bold text-[#12432f] mb-5">
            {t('faq_title', 'সাধারণ জিজ্ঞাসা (FAQ)')}
          </h3>
          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="border border-[#dcd4c0] rounded-xs overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full text-left p-4 bg-[#faf7f0] hover:bg-[#f1ece0] transition-colors flex items-center justify-between font-bold text-base sm:text-lg text-[#12432f] cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-emerald-800 transition-transform flex-none ml-2 ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="p-4 text-base sm:text-[16.5px] text-[#3a463f] leading-relaxed bg-white border-t border-[#dcd4c0]">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
