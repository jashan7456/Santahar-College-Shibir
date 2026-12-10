import React, { useState, useEffect, useRef } from 'react';
import { SiteData, CollegeNotice, NewsItem } from './types';
import { initialSiteData } from './data/initialData';
import {
  loadSiteData,
  loadCachedSiteData,
  checkAdminAuth,
  setAdminAuth,
  setSyncedBaseline,
  saveLocalCacheOnly,
} from './utils/storage';
import {
  loadSiteDataFromFirestore,
  fetchNewsByIdFromFirestore,
} from './utils/firebaseSync';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { CollegeNoticePage } from './components/CollegeNoticePage';
import { AboutPage } from './components/AboutPage';
import { MissionPage } from './components/MissionPage';
import { NewsPage } from './components/NewsPage';
import { ActivitiesPage } from './components/ActivitiesPage';
import { LeadershipPage } from './components/LeadershipPage';
import { SupporterFormPage } from './components/SupporterFormPage';
import { ScholarshipPage } from './components/ScholarshipPage';
import { ContactPage } from './components/ContactPage';
import { CustomFormPage } from './components/CustomFormPage';
import { AdminPanel } from './components/AdminPanel';
import { AdminLogin } from './components/AdminLogin';
import { PageLoadingSkeleton } from './components/PageLoadingSkeleton';

function getRequestedNewsIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#/, '');
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const searchParams = new URLSearchParams(window.location.search);
  const newsParam = searchParams.get('news')?.trim();

  if (newsParam) {
    return newsParam;
  }
  if (hash.startsWith('news-') || hash.startsWith('news/')) {
    const id = hash.replace(/^news[-/]/, '').trim();
    if (id) return id;
  }
  if (path.startsWith('news/')) {
    const id = path.replace(/^news\//, '').trim();
    if (id) return id;
  }
  return null;
}

function findNewsItemById(newsItems: NewsItem[] = [], targetId: string): NewsItem | undefined {
  const safeTarget = targetId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return newsItems.find(
    (n) => n.id === targetId || n.id.replace(/[^a-zA-Z0-9_-]/g, '_') === safeTarget
  );
}

function resolveRouteFromLocation(newsItems: NewsItem[] = []): {
  page: string;
  news: NewsItem | null;
} {
  if (typeof window === 'undefined') return { page: 'home', news: null };
  const hash = window.location.hash.replace(/^#/, '');
  const path = window.location.pathname.replace(/^\/+|\/+$/g, '');
  const requestedNewsId = getRequestedNewsIdFromUrl();

  if (requestedNewsId) {
    const found = findNewsItemById(newsItems, requestedNewsId);
    return {
      page: 'news',
      news: found || null,
    };
  }

  const target = hash || path;
  if (!target || target === 'home') {
    return { page: 'home', news: null };
  }
  if (target === 'news') {
    return { page: 'news', news: null };
  }
  if (target === 'activities') {
    return { page: 'campus', news: null };
  }
  if (target === 'supporter') {
    return { page: 'supporter-form', news: null };
  }
  return { page: target, news: null };
}

export default function App() {
  const initialCachedRef = useRef<SiteData | null>(loadCachedSiteData());
  const requestedNewsIdOnMount = useRef<string | null>(getRequestedNewsIdFromUrl());
  const initialRoute = resolveRouteFromLocation(initialCachedRef.current?.newsItems || []);

  const [siteData, setSiteData] = useState<SiteData>(
    () => initialCachedRef.current || initialSiteData
  );
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (!initialCachedRef.current) return true;
    if (requestedNewsIdOnMount.current && !initialRoute.news) return true;
    return false;
  });
  const [loadError, setLoadError] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<string>(() => initialRoute.page);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => checkAdminAuth());
  const [selectedNotice, setSelectedNotice] = useState<CollegeNotice | null>(null);
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(() => initialRoute.news);
  const [currentTheme, setCurrentTheme] = useState<string>(() => {
    return (
      initialCachedRef.current?.generalSettings.activeTheme ||
      localStorage.getItem('sgc_active_theme') ||
      'classic-green'
    );
  });

  // Apply theme to html root
  useEffect(() => {
    const active = siteData.generalSettings.activeTheme || currentTheme || 'classic-green';
    document.documentElement.setAttribute('data-theme', active);
    localStorage.setItem('sgc_active_theme', active);
  }, [currentTheme, siteData.generalSettings.activeTheme]);

  // Sync when siteData changes theme
  useEffect(() => {
    if (siteData.generalSettings.activeTheme) {
      setCurrentTheme(siteData.generalSettings.activeTheme);
      document.documentElement.setAttribute('data-theme', siteData.generalSettings.activeTheme);
      localStorage.setItem('sgc_active_theme', siteData.generalSettings.activeTheme);
    }
  }, [siteData.generalSettings.activeTheme]);

  // Sync data across tabs and storage updates
  useEffect(() => {
    const handleUpdate = () => {
      setSiteData(loadSiteData());
      setIsAdminLoggedIn(checkAdminAuth());
    };
    window.addEventListener('sgc_data_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('sgc_data_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const currentPageRef = useRef(currentPage);
  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  const siteDataRef = useRef(siteData);
  useEffect(() => {
    siteDataRef.current = siteData;
  }, [siteData]);

  const syncFnRef = useRef<((force?: boolean) => Promise<void>) | null>(null);

  // Cross-device live data synchronization (instant localStorage cache + silent background Firebase update)
  useEffect(() => {
    let cancelled = false;
    let lastFirestoreFetch = 0;

    const syncFromFirestore = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastFirestoreFetch < 30_000) return;
      lastFirestoreFetch = now;
      try {
        let remoteData = await loadSiteDataFromFirestore(siteDataRef.current);
        if (cancelled) return;
        if (!remoteData) {
          if (!initialCachedRef.current) {
            setLoadError(true);
            setIsLoading(false);
          }
          return;
        }

        // If a specific news article was requested via ?news=<id> and wasn't in the initial batch, fetch it directly
        const requestedNewsId = getRequestedNewsIdFromUrl();
        if (requestedNewsId && !findNewsItemById(remoteData.newsItems, requestedNewsId)) {
          const directArticle = await fetchNewsByIdFromFirestore(requestedNewsId);
          if (cancelled) return;
          if (directArticle) {
            remoteData = {
              ...remoteData,
              newsItems: [directArticle, ...(remoteData.newsItems || [])],
            };
          }
        }

        const nextRoute = resolveRouteFromLocation(remoteData.newsItems);

        initialCachedRef.current = remoteData;
        setSyncedBaseline(remoteData);
        setSiteData(remoteData);
        saveLocalCacheOnly(remoteData);

        if (nextRoute.news || getRequestedNewsIdFromUrl()) {
          setCurrentPage(nextRoute.page);
          setSelectedNews(nextRoute.news);
        }

        setLoadError(false);
        setIsLoading(false);
      } catch (err) {
        console.warn('Firestore load warning:', err);
        if (!cancelled && !initialCachedRef.current) {
          setLoadError(true);
          setIsLoading(false);
        }
      }
    };

    syncFnRef.current = syncFromFirestore;
    syncFromFirestore(true);

    const handleFocus = () => {
      if (currentPageRef.current !== 'admin') {
        syncFromFirestore(false);
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Sync routing on load or change (supports clean Vercel paths, hash URLs, and ?news= short links)
  useEffect(() => {
    const handleRouteChange = () => {
      const next = resolveRouteFromLocation(siteData.newsItems);
      setSelectedNews(next.news);
      setCurrentPage(next.page);
    };
    handleRouteChange();
    window.addEventListener('hashchange', handleRouteChange);
    window.addEventListener('popstate', handleRouteChange);
    return () => {
      window.removeEventListener('hashchange', handleRouteChange);
      window.removeEventListener('popstate', handleRouteChange);
    };
  }, [siteData.newsItems]);

  // Dynamic SEO meta tags update based on siteData
  useEffect(() => {
    if (siteData.generalSettings.siteTitle) {
      document.title = siteData.generalSettings.siteTitle;
    }

    const updateMeta = (selector: string, content: string) => {
      let tag = document.querySelector(selector);
      if (tag) {
        tag.setAttribute('content', content);
      }
    };

    if (siteData.generalSettings.metaDescription) {
      updateMeta('meta[name="description"]', siteData.generalSettings.metaDescription);
      updateMeta('meta[property="og:description"]', siteData.generalSettings.metaDescription);
    }
    if (siteData.generalSettings.metaKeywords) {
      updateMeta('meta[name="keywords"]', siteData.generalSettings.metaKeywords);
    }
    if (siteData.generalSettings.siteTitle) {
      updateMeta('meta[property="og:title"]', siteData.generalSettings.siteTitle);
    }
  }, [siteData]);

  const pushCleanUrl = (nextPath: string) => {
    try {
      const currentFull = window.location.pathname + window.location.search;
      if (currentFull !== nextPath) {
        window.history.pushState(null, '', nextPath);
      }
    } catch {
      // Fallback safely if history pushState is restricted
    }
  };

  const pageToPath = (page: string): string => {
    if (!page || page === 'home') return '/';
    if (page === 'campus') return '/activities';
    if (page === 'supporter-form') return '/supporter';
    return `/${page.replace(/^\/+/, '')}`;
  };

  const handleNavigate = (page: string) => {
    if (page === 'news') {
      setSelectedNews(null);
    }
    setCurrentPage(page);
    pushCleanUrl(pageToPath(page));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNoticeSelect = (notice: CollegeNotice) => {
    setSelectedNotice(notice);
    handleNavigate('college-notice');
  };

  const handleNewsSelect = (news: NewsItem) => {
    setSelectedNews(news);
    setCurrentPage('news');
    pushCleanUrl(`/news?news=${encodeURIComponent(news.id)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAdminLogout = () => {
    setAdminAuth(false);
    setIsAdminLoggedIn(false);
    handleNavigate('home');
  };

  if (isLoading || loadError) {
    return (
      <PageLoadingSkeleton
        hasError={loadError && !isLoading}
        onRetry={() => {
          setIsLoading(true);
          setLoadError(false);
          syncFnRef.current?.(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#faf7f0] text-[#242a26]">
      {/* Header with Navigation */}
      <Header
        settings={siteData.generalSettings}
        menuItems={siteData.menuItems}
        currentPage={currentPage}
        onNavigate={handleNavigate}
        isAdminLoggedIn={isAdminLoggedIn}
      />

      {/* Main Content Area */}
      <main className="flex-grow">
        {currentPage === 'home' && (
          <HomePage
            data={siteData}
            onNavigate={handleNavigate}
            onSelectNotice={handleNoticeSelect}
            onSelectNews={handleNewsSelect}
          />
        )}

        {currentPage === 'college-notice' && (
          <CollegeNoticePage
            notices={siteData.collegeNotices}
            settings={siteData.generalSettings}
            onNavigate={handleNavigate}
            initialSelectedNotice={selectedNotice}
          />
        )}

        {currentPage === 'about' && (
          <AboutPage data={siteData} onNavigate={handleNavigate} />
        )}

        {currentPage === 'mission' && (
          <MissionPage data={siteData} onNavigate={handleNavigate} />
        )}

        {currentPage === 'news' && (
          <NewsPage
            newsItems={siteData.newsItems}
            onNavigate={handleNavigate}
            initialSelectedNews={selectedNews}
            onSelectNews={(item) => {
              setSelectedNews(item);
              if (item) {
                pushCleanUrl(`/news?news=${encodeURIComponent(item.id)}`);
              } else {
                pushCleanUrl('/news');
              }
            }}
          />
        )}

        {(currentPage === 'campus' || currentPage === 'activities') && (
          <ActivitiesPage data={siteData} onNavigate={handleNavigate} />
        )}

        {currentPage === 'leadership' && (
          <LeadershipPage data={siteData} onNavigate={handleNavigate} />
        )}

        {(currentPage === 'supporter-form' || currentPage === 'supporter') && (
          <SupporterFormPage
            data={siteData}
            onNavigate={handleNavigate}
            onFormSubmitted={() => {
              setSiteData(loadSiteData());
            }}
          />
        )}

        {currentPage === 'scholarship' && (
          <ScholarshipPage
            data={siteData}
            onNavigate={handleNavigate}
            onFormSubmitted={() => {
              setSiteData(loadSiteData());
            }}
          />
        )}

        {currentPage === 'contact' && (
          <ContactPage data={siteData} onNavigate={handleNavigate} />
        )}

        {(currentPage === 'event-forms' ||
          currentPage.startsWith('form-') ||
          currentPage.startsWith('form:') ||
          (siteData.customForms || []).some(
            (f) => f.id === currentPage || f.id === currentPage.replace('form-', '')
          )) && (
          <CustomFormPage
            forms={siteData.customForms || []}
            activeFormId={
              currentPage === 'event-forms'
                ? null
                : (siteData.customForms || []).find(
                    (f) => f.id === currentPage || f.id === currentPage.replace('form-', '')
                  )?.id || null
            }
            onNavigateHome={() => handleNavigate('home')}
            onSelectForm={(formId) => handleNavigate(formId)}
          />
        )}

        {currentPage === 'admin' &&
          (isAdminLoggedIn ? (
            <AdminPanel
              data={siteData}
              onDataChange={(newData) => setSiteData(newData)}
              onNavigate={handleNavigate}
              onLogout={handleAdminLogout}
            />
          ) : (
            <AdminLogin
              onSuccess={() => {
                setIsAdminLoggedIn(true);
              }}
              onCancel={() => handleNavigate('home')}
            />
          ))}
      </main>

      {/* Footer */}
      <Footer
        settings={siteData.generalSettings}
        footerLinks={siteData.footerLinks}
        onNavigate={handleNavigate}
      />
    </div>
  );
}
