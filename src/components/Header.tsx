import React, { useState } from 'react';
import { GeneralSettings, MenuItem } from '../types';
import { defaultMenuItems } from '../data/initialData';
import { Menu, X, Shield, Lock, ExternalLink } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface HeaderProps {
  settings: GeneralSettings;
  menuItems?: MenuItem[];
  currentPage: string;
  onNavigate: (page: string) => void;
  isAdminLoggedIn: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  settings,
  menuItems,
  currentPage,
  onNavigate,
  isAdminLoggedIn,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useLanguage();

  // Use configured menu items or fallback to default
  const activeMenuItems = (
    menuItems && menuItems.length > 0 ? menuItems : defaultMenuItems
  ).filter((item) => item.isVisible !== false);

  const getMenuItemLabel = (item: MenuItem): string => {
    return item.label;
  };

  const handleItemClick = (item: MenuItem) => {
    if (item.linkType === 'external' && item.externalUrl) {
      if (item.openInNewTab) {
        window.open(item.externalUrl, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = item.externalUrl;
      }
    } else if (item.pageId) {
      onNavigate(item.pageId);
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavClick = (pageId: string) => {
    onNavigate(pageId);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* কাজ চলমান বার / Construction Bar */}
      {settings.showConstructionBar && (
        <div className="construction-bar flex items-center justify-center gap-1.5 px-3 py-2 text-[13.5px] sm:text-[15px] font-medium leading-snug">
          <span>{settings.constructionBarText}</span>
        </div>
      )}

      {/* প্রধান হেডার / Site Header */}
      <header className="site">
        <div className="header-inner wrap flex items-center justify-between py-2.5 sm:py-4 px-3 sm:px-5 gap-2 sm:gap-4">
          {/* লোগো ও ব্র্যান্ড নাম */}
          <div
            onClick={() => handleNavClick('home')}
            className="brand select-none cursor-pointer flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1"
            role="button"
            tabIndex={0}
          >
            <div className="emblem w-11 h-11 sm:w-[58px] sm:h-[58px] min-w-[44px] sm:min-w-[58px] flex items-center justify-center flex-none overflow-hidden">
              <img
                src="/images/shibir.svg"
                alt="বাংলাদেশ ইসলামী ছাত্রশিবির লোগো"
                className="w-full h-full object-contain drop-shadow-xs flex-none"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div className="brand-text min-w-0 flex-1">
              <div className="name-bn text-[17.5px] sm:text-[23px] font-bold leading-tight">
                {settings.orgNameBn}
              </div>
              <div className="name-sub text-[15px] sm:text-[18.5px] font-bold mt-0.5 leading-snug">
                {settings.orgBranchBn}
              </div>
            </div>
          </div>

          {/* ডানদিকের অ্যাকশন বাটন / প্রশাসন বাটন (শুধুমাত্র ডেক্সটপ ও ট্যাবলেটে, মোবাইলে সম্পূর্ণভাবে লুকানো) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 flex-none">
            <div className="hidden md:flex items-center header-admin-wrapper">
              <button
                onClick={() => handleNavClick('admin')}
                className={`header-admin-btn btn ${isAdminLoggedIn ? 'btn-gold' : 'btn-outline'} text-sm sm:text-base py-2 px-4 items-center gap-1.5 flex-none`}
                title={isAdminLoggedIn ? t('adminDashboardBtn', 'প্রশাসন ড্যাশবোর্ড') : t('adminLoginBtn', 'শিবির প্রশাসন লগইন')}
              >
                {isAdminLoggedIn ? (
                  <>
                    <Shield className="w-4 h-4 flex-none" />
                    <span>{t('adminDashboardBtn', 'প্রশাসন ড্যাশবোর্ড')}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 flex-none" />
                    <span>{t('adminLoginBtn', 'শিবির প্রশাসন লগইন')}</span>
                  </>
                )}
              </button>
            </div>

            {/* মোবাইল মেনু টগল বাটন */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-1.5 sm:p-2 rounded text-emerald-900 hover:bg-emerald-50 focus:outline-none border border-emerald-800/25 flex items-center justify-center flex-none min-w-[40px] min-h-[40px]"
              aria-label="মেনু খুলুন"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* ডেক্সটপ নেভিগেশন বার */}
        <nav className="mainnav hidden md:block">
          <div className="wrap flex items-center flex-wrap">
            {activeMenuItems.map((item) => {
              const isCurrentPage = item.linkType === 'page' && currentPage === item.pageId;
              const displayLabel = getMenuItemLabel(item);
              return (
                <a
                  key={item.id}
                  href={
                    item.linkType === 'external'
                      ? item.externalUrl || '#'
                      : `#${item.pageId || 'home'}`
                  }
                  target={
                    item.linkType === 'external' && item.openInNewTab ? '_blank' : undefined
                  }
                  rel={
                    item.linkType === 'external' && item.openInNewTab
                      ? 'noopener noreferrer'
                      : undefined
                  }
                  onClick={(e) => {
                    if (item.linkType !== 'external' || !item.openInNewTab) {
                      e.preventDefault();
                    }
                    handleItemClick(item);
                  }}
                  className={`inline-flex items-center gap-1.5 ${isCurrentPage ? 'active' : ''}`}
                >
                  <span>{displayLabel}</span>
                  {item.linkType === 'external' && (
                    <ExternalLink className="w-3.5 h-3.5 opacity-70 ml-0.5" />
                  )}
                </a>
              );
            })}
          </div>
        </nav>

        {/* মোবাইল নেভিগেশন ড্রয়ার */}
        {mobileMenuOpen && (
          <nav className="md:hidden bg-[#12432f] border-t border-[#1a5a3d] px-4 py-3 text-white animate-fadeIn">
            <div className="flex flex-col space-y-1.5">
              {activeMenuItems.map((item) => {
                const isCurrentPage = item.linkType === 'page' && currentPage === item.pageId;
                const displayLabel = getMenuItemLabel(item);
                return (
                  <button
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={`text-left px-3.5 py-3 rounded text-[16px] font-medium transition-colors flex items-center justify-between ${
                      isCurrentPage
                        ? 'bg-[#1a5a3d] text-[#c89b3c] font-bold border-l-4 border-[#c89b3c]'
                        : 'text-emerald-50 hover:bg-[#1a5a3d]'
                    }`}
                  >
                    <span>{displayLabel}</span>
                    {item.linkType === 'external' && (
                      <ExternalLink className="w-4 h-4 opacity-70 text-[#c89b3c]" />
                    )}
                  </button>
                );
              })}
              <div className="pt-2 border-t border-emerald-700/50 mt-2">
                <button
                  onClick={() => handleNavClick('admin')}
                  className="w-full text-left px-3.5 py-3 rounded text-[15.5px] text-amber-300 font-semibold flex items-center gap-2.5 hover:bg-[#1a5a3d]"
                >
                  <Shield className="w-4 h-4" />
                  <span>
                    {isAdminLoggedIn
                      ? t('adminDashboardBtn', 'প্রশাসন ড্যাশবোর্ড')
                      : t('adminLoginBtn', 'শিবির প্রশাসন লগইন')}
                  </span>
                </button>
              </div>
            </div>
          </nav>
        )}
      </header>
    </>
  );
};
