import React from 'react';
import { SiteData } from '../types';
import { ArrowLeft, User, Phone, GraduationCap, ShieldCheck, Mail } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface LeadershipPageProps {
  data: SiteData;
  onNavigate: (page: string) => void;
}

export const LeadershipPage: React.FC<LeadershipPageProps> = ({ data, onNavigate }) => {
  const { t } = useLanguage();
  const [imgError, setImgError] = React.useState(false);

  const visibleMembers = (data.committeeMembers || []).filter((member) => !member.isHidden);
  const isSectionHidden = !!data.hideCommitteeSection;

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
              {t('nav_leadership', 'সাংগঠনিক কাঠামো ও দায়িত্বশীলবৃন্দ')}
            </h1>
            <p className="section-sub mb-4 text-base sm:text-lg text-gray-700">
              {t('orgName', data.generalSettings.orgNameBn)}, {t('orgBranch', data.generalSettings.orgBranchBn)}
            </p>
          </div>
        </div>

        {/* President's Message Banner */}
        <div className="principal rounded-sm mb-12 shadow-sm">
          <div className="photo">
            {!imgError && data.presidentInfo.photoUrl && !data.presidentInfo.photoUrl.includes('placeholder') ? (
              <img
                src={data.presidentInfo.photoUrl}
                alt={data.presidentInfo.name}
                className="w-full h-full object-cover block"
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="w-full h-full bg-[#12432f] flex items-center justify-center text-[#c89b3c]">
                <User className="w-16 h-16" />
              </div>
            )}
          </div>
          <div>
            <h4 className="text-base sm:text-lg font-bold text-amber-300">{data.presidentInfo.designation ? `${data.presidentInfo.designation}র বাণী` : 'শাখা সভাপতির বাণী'}</h4>
            <h3 className="text-2xl sm:text-3xl font-bold">{data.presidentInfo.name}</h3>
            <p className="mb-4 text-base sm:text-lg text-emerald-100 leading-relaxed font-medium">{data.presidentInfo.speech}</p>
            {data.presidentInfo.extendedBio && (
              <p className="text-sm sm:text-base text-emerald-200 border-t border-white/20 pt-3">
                {data.presidentInfo.extendedBio}
              </p>
            )}
          </div>
        </div>

        {/* Organizational Structure Section */}
        {!isSectionHidden && (
          <div className="mb-12">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl sm:text-3xl font-bold text-[#12432f] flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-[#c89b3c]" />
                <span>{t('leadership_council_title', 'শাখা পরিষদ ও বিভাগীয় দায়িত্বশীল তালিকা')}</span>
              </h3>
            </div>

            {visibleMembers.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleMembers.map((member) => (
                  <div
                    key={member.id}
                    className="card-plain bg-white border border-[#dcd4c0] hover:border-[#12432f] transition-all p-5 flex flex-col justify-between rounded-xs"
                  >
                    <div>
                      <div className="flex items-center gap-3.5 mb-3.5">
                        {member.photoUrl ? (
                          <img
                            src={member.photoUrl}
                            alt={member.name}
                            className="w-14 h-14 rounded-full object-cover border-2 border-[#c89b3c]/40 flex-none"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-[#e5efe8] text-[#12432f] flex items-center justify-center font-bold text-xl border-2 border-[#c89b3c]/40 flex-none">
                            {member.name.charAt(0)}
                          </div>
                        )}
                        <div>
                          <h4 className="font-bold text-[#12432f] text-base sm:text-lg leading-snug">
                            {member.name}
                          </h4>
                          <span className="text-sm font-bold text-[#8a6519] block mt-0.5">
                            {member.designation}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 text-sm text-gray-700 mb-4 pl-1">
                        <div className="flex items-center gap-2">
                          <GraduationCap className="w-4 h-4 text-emerald-800 flex-none" />
                          <span>{member.department}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-500">{t('leadership_session', 'সেশন')}:</span>
                          <span>{member.session}</span>
                        </div>
                      </div>
                    </div>

                    {!data.generalSettings.hideCommitteePhone && !data.generalSettings.hideContactPhone && member.phone && (
                      <div className="pt-3 border-t border-[#dcd4c0] flex items-center justify-between text-sm">
                        <span className="text-gray-600 font-medium">{t('leadership_contact', 'যোগাযোগ')}:</span>
                        <a
                          href={`tel:${member.phone}`}
                          className="font-bold text-emerald-800 hover:text-emerald-950 flex items-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#c89b3c]" />
                          <span>{member.phone}</span>
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-[#faf7f0] border border-[#dcd4c0] text-gray-700 rounded-sm p-8 text-center">
                <p className="font-semibold text-base sm:text-lg text-[#12432f] mb-1">
                  {t('leadership_updating_title', 'দায়িত্বশীল তালিকা হালনাগাদ হচ্ছে')}
                </p>
                <p className="text-sm text-gray-600">
                  {t('leadership_updating_desc', 'সান্তাহার সরকারি কলেজ শাখার নতুন দায়িত্বশীলদের তালিকা শীঘ্রই এখানে প্রকাশ করা হবে।')}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Structure Overview */}
        <div className="card-plain bg-white border border-[#dcd4c0] p-6 sm:p-8 mb-8 rounded-xs">
          <h4 className="text-xl font-bold text-[#12432f] mb-3">
            {t('leadership_guideline_title', 'সাংগঠনিক কাঠামো সংক্রান্ত নীতিমালা')}
          </h4>
          <p className="text-base sm:text-[16.5px] text-[#3a463f] leading-relaxed">
            {t('leadership_guideline_desc', 'বাংলাদেশ ইসলামী ছাত্রশিবিরের প্রতিটি শাখা গণতান্ত্রিক পরামর্শ (শুরা) এবং সাথী-সদস্যদের মতামতের ভিত্তিতে পরিচালিত হয়। সান্তাহার সরকারি কলেজ শাখায় উচ্চ মাধ্যমিক (এইচএসসি), ডিগ্রি (পাস) এবং অনার্স (সম্মান) কোর্সের শিক্ষার্থীদের প্রতিনিধিত্ব নিয়ে সমন্বয় পরিষদ গঠিত।')}
          </p>
        </div>

        <div className="flex justify-center">
          <button
            onClick={() => onNavigate('supporter-form')}
            className="btn btn-gold text-sm sm:text-base py-2.5 px-6 cursor-pointer font-bold"
          >
            {t('leadership_apply_btn', 'আপনিও সদস্য হতে আবেদন করুন »')}
          </button>
        </div>
      </div>
    </div>
  );
};
