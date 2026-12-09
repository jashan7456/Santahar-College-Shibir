import React from 'react';
import { GeneralSettings, FooterLinkItem } from '../types';
import { MapPin, Phone, Mail, Globe, Facebook, Youtube, Send, ExternalLink } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { defaultFooterLinks } from '../data/initialData';

interface FooterProps {
  settings: GeneralSettings;
  footerLinks?: FooterLinkItem[];
  onNavigate: (page: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, footerLinks, onNavigate }) => {
  const { t } = useLanguage();

  const copyrightText =
    settings.footerCopyright ||
    t('footer_rights', 'সর্বস্বত্ব সংরক্ষিত © ২০২৬ বাংলাদেশ ইসলামী ছাত্রশিবির, সান্তাহার সরকারি কলেজ শাখা।');

  const linksToUse =
    footerLinks !== undefined && Array.isArray(footerLinks) ? footerLinks : defaultFooterLinks;
  const quickLinks = linksToUse.filter((l) => l.column !== 'services' && l.isVisible !== false);
  const servicesLinks = linksToUse.filter((l) => l.column === 'services' && l.isVisible !== false);

  return (
    <footer id="contact" className="bg-[#0c2a1f] text-[#cfd9d2] pt-12 border-t-4 border-[#c89b3c]">
      <div className="max-w-[1180px] w-full mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10">
          {/* Column 1: Organization Bio */}
          <div>
            <div className="flex items-center gap-3 mb-3.5">
              <div className="w-11 h-11 flex-none bg-white/10 rounded-full p-1.5 flex items-center justify-center border border-white/15">
                <img
                  src="/images/shibir.svg"
                  alt="বাংলাদেশ ইসলামী ছাত্রশিবির লোগো"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="text-white font-bold text-[18px] leading-tight">
                  {settings.orgNameBn}
                </div>
                <div className="text-[14px] text-[#a4b5ab] mt-0.5 font-medium">
                  {settings.orgBranchBn}
                </div>
              </div>
            </div>
            <p className="text-[15.5px] text-[#c0cdc5] leading-relaxed">
              {t('footer_desc')}
            </p>
            <div className="flex items-center gap-3 mt-4 text-[#c89b3c]">
              <a
                href={settings.facebookUrl || '#'}
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-[#12432f] flex items-center justify-center hover:bg-[#c89b3c] hover:text-[#0c2a1f] transition-colors border border-white/10 shadow-xs"
                title="Facebook"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href={settings.telegramUrl || '#'}
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-[#12432f] flex items-center justify-center hover:bg-[#c89b3c] hover:text-[#0c2a1f] transition-colors border border-white/10 shadow-xs"
                title="Telegram"
              >
                <Send className="w-4 h-4" />
              </a>
              <a
                href={settings.youtubeUrl || '#'}
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-full bg-[#12432f] flex items-center justify-center hover:bg-[#c89b3c] hover:text-[#0c2a1f] transition-colors border border-white/10 shadow-xs"
                title="YouTube"
              >
                <Youtube className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Column 2: Important Links */}
          <div>
            <h5 className="text-white text-[18px] font-bold mb-4 pb-1.5 border-b border-white/10 inline-block">
              {t('footer_quick_links', 'গুরুত্বপূর্ণ লিঙ্ক')}
            </h5>
            <ul className="space-y-2.5 text-[15.5px] text-[#c0cdc5]">
              {quickLinks.map((link) => (
                <li key={link.id}>
                  {link.linkType === 'external' ? (
                    <a
                      href={link.externalUrl || '#'}
                      target={link.openInNewTab ? '_blank' : undefined}
                      rel="noreferrer"
                      className="hover:text-[#c89b3c] transition-colors text-left flex items-center gap-1.5"
                    >
                      <span className="text-[#c89b3c] text-sm">›</span>
                      <span>{link.label}</span>
                      {link.openInNewTab && (
                        <ExternalLink className="w-3 h-3 opacity-60 ml-0.5" />
                      )}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (link.openInNewTab) {
                          window.open('#' + (link.pageId || 'home'), '_blank');
                        } else {
                          onNavigate(link.pageId || 'home');
                        }
                      }}
                      className="hover:text-[#c89b3c] transition-colors text-left cursor-pointer flex items-center gap-1.5"
                    >
                      <span className="text-[#c89b3c] text-sm">›</span>
                      <span>{link.label}</span>
                      {link.openInNewTab && (
                        <ExternalLink className="w-3 h-3 opacity-60 ml-0.5" />
                      )}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Member Services */}
          <div>
            <h5 className="text-white text-[18px] font-bold mb-4 pb-1.5 border-b border-white/10 inline-block">
              {t('menu_supporter', 'সদস্য সেবা ও পোর্টাল')}
            </h5>
            <ul className="space-y-2.5 text-[15.5px] text-[#c0cdc5]">
              {servicesLinks.map((link) => (
                <li key={link.id}>
                  {link.linkType === 'external' ? (
                    <a
                      href={link.externalUrl || '#'}
                      target={link.openInNewTab ? '_blank' : undefined}
                      rel="noreferrer"
                      className="hover:text-[#c89b3c] transition-colors text-left flex items-center gap-1.5"
                    >
                      <span className="text-[#c89b3c] text-sm">›</span>
                      <span>{link.label}</span>
                      {link.openInNewTab && (
                        <ExternalLink className="w-3 h-3 opacity-60 ml-0.5" />
                      )}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (link.openInNewTab) {
                          window.open('#' + (link.pageId || 'home'), '_blank');
                        } else {
                          onNavigate(link.pageId || 'home');
                        }
                      }}
                      className={`transition-colors text-left cursor-pointer flex items-center gap-1.5 ${
                        link.pageId === 'admin'
                          ? 'hover:text-emerald-300 text-[#c89b3c] font-semibold pt-1'
                          : 'hover:text-[#c89b3c]'
                      }`}
                    >
                      <span className="text-[#c89b3c] text-sm">›</span>
                      <span>{link.label}</span>
                      {link.openInNewTab && (
                        <ExternalLink className="w-3 h-3 opacity-60 ml-0.5" />
                      )}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Contact Information */}
          <div>
            <h5 className="text-white text-[18px] font-bold mb-4 pb-1.5 border-b border-white/10 inline-block">
              {t('footer_contact_info', 'যোগাযোগ')}
            </h5>
            <div className="space-y-3 text-[15.5px] text-[#c0cdc5]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#c89b3c] flex-none mt-1" />
                <span>
                  {settings.contactAddress}
                </span>
              </p>
              {!settings.hideContactPhone && settings.contactPhone && (
                <p className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#c89b3c] flex-none" />
                  <span className="ltr-only font-mono text-[14.5px]">{settings.contactPhone}</span>
                </p>
              )}
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#c89b3c] flex-none" />
                <span className="ltr-only text-[14.5px]">{settings.contactEmail}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#c89b3c] flex-none" />
                <span className="text-[#c89b3c] ltr-only font-mono text-[14.5px]">sgcshibir.bond</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Bottom Bar */}
      <div className="border-t border-white/10 bg-[#071c14] py-4">
        <div className="max-w-[1180px] w-full mx-auto px-4 sm:px-6 text-center">
          <div className="text-[14.5px] text-[#b4c5bc] leading-relaxed">
            {copyrightText}
          </div>
        </div>
      </div>
    </footer>
  );
};
