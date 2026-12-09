import { SiteData, SupporterSubmission, ScholarshipSubmission, ContactMessage, FormResponse, CustomForm } from '../types';
import { initialSiteData } from '../data/initialData';
import { sortItemsByDate } from './dateUtils';
import { saveToInfinityFree, shouldUseInfinityFreeApi } from './infinityFreeSync';
import { syncDiffToFirestore } from './firebaseSync';

const STORAGE_KEY = 'sgcshibir_site_data_v1';
const ADMIN_AUTH_KEY = 'sgcshibir_admin_authenticated';
const ADMIN_PASS_KEY = 'sgcshibir_admin_password';

let syncedBaseline: SiteData | null = null;

export function setSyncedBaseline(data: SiteData | null): void {
  syncedBaseline = data;
}

export function saveLocalCacheOnly(data: SiteData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('localStorage quota exceeded. Storing lightweight version in browser cache:', err);
    try {
      const lightweight: SiteData = {
        ...data,
        heroSlides: (data.heroSlides || []).map((s, idx) => ({
          ...s,
          imageUrl:
            s.imageUrl && s.imageUrl.startsWith('data:') && s.imageUrl.length > 90000
              ? `/images/hero-banner-${(idx % 2) + 1}.svg`
              : s.imageUrl,
        })),
        collegeNotices: (data.collegeNotices || []).map((n) => ({
          ...n,
          attachments: (n.attachments || []).map((a) => {
            if (a.url && a.url.startsWith('data:') && a.url.length > 40000) {
              return { ...a, url: '#' };
            }
            return a;
          }),
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
    } catch (innerErr) {
      console.error('Failed to save to localStorage even with lightweight data:', innerErr);
    }
  }
}

export function loadSiteData(): SiteData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialSiteData));
      return initialSiteData;
    }
    const parsed = JSON.parse(raw);
    // Deep merge or check critical fields
    return {
      ...initialSiteData,
      ...parsed,
      generalSettings: {
        ...initialSiteData.generalSettings,
        ...(parsed.generalSettings || {}),
      },
      aboutText: (() => {
        const text = {
          ...initialSiteData.aboutText,
          ...(parsed.aboutText || {}),
        };
        if (text.historyHtml && !text.historyHtml.includes('অনার্স')) {
          text.historyHtml = initialSiteData.aboutText.historyHtml;
        }
        return text;
      })(),
      missionSection: {
        ...initialSiteData.missionSection,
        ...(parsed.missionSection || {}),
        title:
          !parsed.missionSection?.title ||
          parsed.missionSection.title === 'আমাদের লক্ষ্য ও উদ্দেশ্য' ||
          parsed.missionSection.title === 'আমাদের লক্ষ্য ও উদ্দেশ্যসমূহ'
            ? initialSiteData.missionSection.title
            : parsed.missionSection.title,
        description:
          !parsed.missionSection?.description ||
          parsed.missionSection.description.includes('আল্লাহ ও রাসূল (সাঃ)-এর দেখানো পথ') ||
          parsed.missionSection.description.includes('সৎ, মেধাবী ও দায়িত্বশীল নাগরিক')
            ? initialSiteData.missionSection.description
            : parsed.missionSection.description,
        programs:
          !parsed.missionSection?.programs ||
          !Array.isArray(parsed.missionSection.programs) ||
          parsed.missionSection.programs.length !== 5 ||
          parsed.missionSection.programs.some(
            (p: any) =>
              p.name === 'শিক্ষা ও ছাত্র-আন্দোলন' ||
              p.name === 'সামগ্রিক বিপ্লব' ||
              p.details?.includes('ক্যাম্পাসের প্রতিটি শিক্ষার্থীর মাঝে') ||
              p.details?.includes('ব্যক্তিত্ব উন্নয়ন এবং কর্মশালার মাধ্যমে') ||
              p.details?.includes('মানব রচিত সকল অন্যায়')
          )
            ? initialSiteData.missionSection.programs
            : parsed.missionSection.programs,
      },
      presidentInfo: {
        ...initialSiteData.presidentInfo,
        ...(parsed.presidentInfo || {}),
      },
      heroSlides: (() => {
        const rawSlides = Array.isArray(parsed.heroSlides) && parsed.heroSlides.length > 0
          ? parsed.heroSlides
          : initialSiteData.heroSlides;
        return rawSlides.map((s: any, idx: number) => ({
          ...s,
          imageUrl: s.imageUrl || `/images/hero-banner-${(idx % 2) + 1}.svg`,
        }));
      })(),
      collegeNotices: (() => {
        if (!Array.isArray(parsed.collegeNotices)) {
          return [];
        }
        // Filter out any legacy sample notices
        const filtered = parsed.collegeNotices.filter(
          (n: any) =>
            !['notice-1', 'notice-2', 'notice-3', 'notice-4', 'notice-5', 'notice-degree-2nd-year-incourse-2026'].includes(n.id)
        );
        return sortItemsByDate(filtered);
      })(),
      newsItems: parsed.newsItems || initialSiteData.newsItems,
      campusTabs: (parsed.campusTabs || initialSiteData.campusTabs).map((tab: any) => ({
        ...tab,
        points: Array.isArray(tab.points)
          ? tab.points.map((pt: string) =>
              pt
                .replace('এইচএসসি ও ডিগ্রি (পাস) বিভাগীয় ইউনিটসমূহ', 'এইচএসসি, ডিগ্রি ও অনার্স বিভাগীয় ইউনিটসমূহ')
                .replace('এইচএসসি শিক্ষার্থীবান্ধব ক্যারিয়ার টক', 'এইচএসসি, ডিগ্রি ও অনার্স শিক্ষার্থীবান্ধব ক্যারিয়ার টক')
            )
          : tab.points,
      })),
      committeeMembers: (parsed.committeeMembers || initialSiteData.committeeMembers).map((m: any) => ({
        ...m,
        isHidden: !!m.isHidden,
      })),
      hideCommitteeSection: parsed.hideCommitteeSection ?? initialSiteData.hideCommitteeSection ?? false,
      supporterSubmissions: parsed.supporterSubmissions || initialSiteData.supporterSubmissions,
      scholarshipSubmissions: parsed.scholarshipSubmissions || initialSiteData.scholarshipSubmissions,
      contactMessages: parsed.contactMessages || initialSiteData.contactMessages,
      menuItems: parsed.menuItems || initialSiteData.menuItems,
      footerLinks: Array.isArray(parsed.footerLinks) ? parsed.footerLinks : initialSiteData.footerLinks,
      customForms: (
        parsed.customForms && parsed.customForms.length > 0
          ? parsed.customForms
          : initialSiteData.customForms
      ).map((form: any) => ({
        ...form,
        fields: Array.isArray(form.fields)
          ? form.fields.map((f: any) => ({
              ...f,
              options: Array.isArray(f.options)
                ? f.options.includes('ডিগ্রি / স্নাতক (পাস প্রথম বর্ষ)') &&
                  !f.options.some((opt: string) => opt.includes('অনার্স') || opt.includes('সম্মান'))
                  ? [
                      ...f.options.slice(0, f.options.indexOf('ডিগ্রি / স্নাতক (পাস প্রথম বর্ষ)') + 1),
                      'অনার্স / স্নাতক (সম্মান প্রথম বর্ষ)',
                      ...f.options.slice(f.options.indexOf('ডিগ্রি / স্নাতক (পাস প্রথম বর্ষ)') + 1),
                    ]
                  : f.options
                : f.options,
            }))
          : form.fields,
      })),
      formResponses: parsed.formResponses || initialSiteData.formResponses || [],
      infinityFreeConfig: (() => {
        const rawCfg = parsed.infinityFreeConfig || {};
        return {
          apiUrl: rawCfg.apiUrl || '/api.php',
          dbHost: rawCfg.dbHost && !rawCfg.dbHost.includes('sql300') ? rawCfg.dbHost : 'sql208.infinityfree.com',
          dbName: rawCfg.dbName && !rawCfg.dbName.includes('epiz_') ? rawCfg.dbName : 'if0_42907505_sgc_shibir',
          dbUser: rawCfg.dbUser && !rawCfg.dbUser.includes('epiz_') ? rawCfg.dbUser : 'if0_42907505',
          dbPass: rawCfg.dbPass || 'PSYdUgPqVgbdS',
          autoSync: rawCfg.autoSync ?? true,
          enabled: true,
          lastSync: rawCfg.lastSync || '',
        };
      })(),
      noticeCategories: (() => {
        const base = Array.isArray(parsed.noticeCategories) && parsed.noticeCategories.length > 0
          ? parsed.noticeCategories
          : (initialSiteData.noticeCategories || []);
        if (!base.includes('অনার্স')) {
          const insertIdx = base.includes('ডিগ্রী (পাস)') ? base.indexOf('ডিগ্রী (পাস)') + 1 : 2;
          const copy = [...base];
          copy.splice(insertIdx, 0, 'অনার্স');
          return copy;
        }
        return base;
      })(),
    };
  } catch (err) {
    console.error('Failed to parse site data from localStorage:', err);
    return initialSiteData;
  }
}

export function saveSiteData(data: SiteData): void {
  const dataToSave: SiteData = {
    ...data,
    collegeNotices: sortItemsByDate(data.collegeNotices || []),
    newsItems: sortItemsByDate(data.newsItems || []),
  };

  // 1. Save to browser localStorage with quota fallback protection
  saveLocalCacheOnly(dataToSave);

  // 2. Dispatch reactive event so other components update immediately
  window.dispatchEvent(new Event('sgc_data_updated'));

  // 3. Persist diff to Firebase Firestore (Primary Cloud Database for Vercel & Custom Domain)
  const prevSnapshot = syncedBaseline;
  syncedBaseline = dataToSave;

  syncDiffToFirestore(prevSnapshot, dataToSave)
    .then(() => {
      window.dispatchEvent(
        new CustomEvent('sgc_sync_status', {
          detail: {
            success: true,
            source: 'firebase',
            message: 'ক্লাউড ডাটাবেজে (Firebase) সফলভাবে সংরক্ষিত হয়েছে',
          },
        })
      );
    })
    .catch((err) => {
      console.warn('Firebase Firestore sync error:', err);
      if (prevSnapshot) {
        syncedBaseline = prevSnapshot;
      }
      window.dispatchEvent(
        new CustomEvent('sgc_sync_status', {
          detail: {
            success: false,
            source: 'firebase',
            message: err?.message || 'ক্লাউড সিঙ্ক ব্যর্থ হয়েছে',
          },
        })
      );
    });

  // 4. Optional legacy InfinityFree PHP sync ONLY when hosted on a PHP server or explicit external endpoint
  const apiUrl = dataToSave.infinityFreeConfig?.apiUrl || '/api.php';
  if (shouldUseInfinityFreeApi(apiUrl)) {
    saveToInfinityFree(apiUrl, dataToSave).catch((err) => {
      console.warn('Optional InfinityFree database sync skipped/failed:', err);
    });
  }
}

export function resetSiteData(): SiteData {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initialSiteData));
  window.dispatchEvent(new Event('sgc_data_updated'));
  return initialSiteData;
}

export function exportSiteDataAsJson(data: SiteData): void {
  const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
    JSON.stringify(data, null, 2)
  )}`;
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', jsonString);
  downloadAnchor.setAttribute(
    'download',
    `sgcshibir_backup_${new Date().toISOString().slice(0, 10)}.json`
  );
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export function importSiteDataFromJson(jsonStr: string): SiteData {
  const parsed = JSON.parse(jsonStr) as SiteData;
  saveSiteData(parsed);
  return parsed;
}

export function addSupporterSubmission(
  submission: Omit<SupporterSubmission, 'id' | 'submittedAt' | 'status'>
): SupporterSubmission {
  const data = loadSiteData();
  const newEntry: SupporterSubmission = {
    ...submission,
    id: 'sup-' + Date.now(),
    submittedAt: new Date().toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    status: 'নতুন',
  };
  data.supporterSubmissions = [newEntry, ...(data.supporterSubmissions || [])];
  saveSiteData(data);
  return newEntry;
}

export function addScholarshipSubmission(
  submission: Omit<ScholarshipSubmission, 'id' | 'submittedAt' | 'status'>
): ScholarshipSubmission {
  const data = loadSiteData();
  const newEntry: ScholarshipSubmission = {
    ...submission,
    id: 'sch-' + Date.now(),
    submittedAt: new Date().toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    status: 'বিবেচনাধীন',
  };
  data.scholarshipSubmissions = [newEntry, ...(data.scholarshipSubmissions || [])];
  saveSiteData(data);
  return newEntry;
}

export function addContactMessage(
  msg: Omit<ContactMessage, 'id' | 'submittedAt' | 'isRead'>
): ContactMessage {
  const data = loadSiteData();
  const newMsg: ContactMessage = {
    ...msg,
    id: 'msg-' + Date.now(),
    submittedAt: new Date().toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    isRead: false,
  };
  data.contactMessages = [newMsg, ...(data.contactMessages || [])];
  saveSiteData(data);
  return newMsg;
}

// Authentication
export function checkAdminAuth(): boolean {
  return localStorage.getItem(ADMIN_AUTH_KEY) === 'true';
}

export function setAdminAuth(isAuth: boolean): void {
  if (isAuth) {
    localStorage.setItem(ADMIN_AUTH_KEY, 'true');
  } else {
    localStorage.removeItem(ADMIN_AUTH_KEY);
  }
}

const ADMIN_DEFAULT_PASSWORD = '*Shibir7456$';

export function getAdminPassword(): string {
  const custom = localStorage.getItem(ADMIN_PASS_KEY);
  if (custom && custom.trim()) return custom.trim();
  const data = loadSiteData();
  if (data.adminPasswordHash && data.adminPasswordHash.trim()) {
    return data.adminPasswordHash.trim();
  }
  return ADMIN_DEFAULT_PASSWORD;
}

export function setAdminPassword(newPass: string): void {
  const trimmed = newPass.trim();
  localStorage.setItem(ADMIN_PASS_KEY, trimmed);
  const data = loadSiteData();
  data.adminPasswordHash = trimmed;
  saveSiteData(data);
}

// ----------------- Custom Form Utilities -----------------
export function submitCustomFormResponse(
  formId: string,
  formTitle: string,
  answers: Record<string, any>
): FormResponse {
  const data = loadSiteData();
  const newResponse: FormResponse = {
    id: 'resp-' + Date.now(),
    formId,
    formTitle,
    submittedAt: new Date().toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    answers,
    status: 'নতুন',
  };
  data.formResponses = [newResponse, ...(data.formResponses || [])];
  saveSiteData(data);
  return newResponse;
}

export function getEmbedVideoUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  // Standard YouTube or Short or Live
  const ytMatch = trimmed.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/
  );
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube.com/embed/${ytMatch[1]}`;
  }
  if (trimmed.includes('/embed/')) {
    return trimmed;
  }
  return null;
}

export function exportFormResponsesAsCsv(
  formTitle: string,
  fields: { id: string; label: string }[],
  responses: FormResponse[]
): void {
  if (responses.length === 0) {
    alert('কোনো রেসপন্স পাওয়া যায়নি।');
    return;
  }

  const headers = ['ক্রম', 'সাবমিট তারিখ', 'স্ট্যাটাস', ...fields.map((f) => f.label)];
  const rows = responses.map((r, idx) => {
    const fieldValues = fields.map((f) => {
      const val = r.answers[f.id];
      if (Array.isArray(val)) {
        return `"${val.join(', ').replace(/"/g, '""')}"`;
      }
      if (val === undefined || val === null) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    });
    return [idx + 1, `"${r.submittedAt}"`, `"${r.status || 'নতুন'}"`, ...fieldValues].join(',');
  });

  const csvContent = '\uFEFF' + [headers.map((h) => `"${h}"`).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${formTitle.replace(/[\s/\\:]+/g, '_')}_responses.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
