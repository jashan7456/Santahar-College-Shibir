import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Language, LanguageOption, SUPPORTED_LANGUAGES } from './types';
import { translations } from './translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
  isRTL: boolean;
  currentLanguage: LanguageOption;
  languages: LanguageOption[];
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'sgc_language';

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('bn');

  const setLanguage = (_lang: Language) => {
    setLanguageState('bn');
    localStorage.setItem(STORAGE_KEY, 'bn');
  };

  useEffect(() => {
    // Ensure storage is reset to bn
    localStorage.setItem(STORAGE_KEY, 'bn');

    // Update HTML attributes
    document.documentElement.lang = 'bn';
    document.documentElement.dir = 'ltr';
    document.body.classList.remove('font-urdu');

    // Update document title dynamically based on language
    const currentTrans = translations.bn;
    if (currentTrans?.siteTitle) {
      document.title = currentTrans.siteTitle;
    }
  }, []);

  const t = (key: string, fallback?: string): string => {
    const langDict = translations.bn;
    if (langDict && langDict[key]) {
      return langDict[key];
    }
    return fallback || key;
  };

  const currentLanguage = SUPPORTED_LANGUAGES[0];

  return (
    <LanguageContext.Provider
      value={{
        language: 'bn',
        setLanguage,
        t,
        isRTL: false,
        currentLanguage,
        languages: SUPPORTED_LANGUAGES,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
