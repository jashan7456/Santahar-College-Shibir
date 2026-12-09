import React from 'react';

interface LanguageSwitcherProps {
  variant?: 'header' | 'mobile' | 'footer';
  className?: string;
}

// Language switcher is no longer displayed as Urdu and English have been removed, leaving only Bangla.
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = () => {
  return null;
};
