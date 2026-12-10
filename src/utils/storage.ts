import { SiteData, SupporterSubmission, ScholarshipSubmission, ContactMessage, FormResponse, CustomForm } from '../types';
import { initialSiteData } from '../data/initialData';
import { sortItemsByDate } from './dateUtils';
import { syncDiffToFirestore } from './firebaseSync';

const STORAGE_KEY = 'sgcshibir_site_data_v1';
const ADMIN_AUTH_KEY = 'sgcshibir_admin_authenticated';
const ADMIN_PASS_KEY = 'sgcshibir_admin_password';

let syncedBaseline: SiteData | null = null;

export function setSyncedBaseline(data: SiteData | null): void {
  syncedBaseline = data;
}

export function saveLocalCacheOnly(data: SiteData): void {
  // Always avoid duplicating massive inline base64 strings across both fileUrl and attachments[0].url in cache
  const deduplicated: SiteData = {
    ...data,
    collegeNotices: (data.collegeNotices || []).map((n) => {
      if (
        n.attachments &&
        n.attachments.length > 0 &&
        n.attachments[0]?.url &&
        n.attachments[0].url !== '#' &&
        n.fileUrl === n.attachments[0].url &&
        n.fileUrl.startsWith('data:') &&
        n.fileUrl.length > 20_000
      ) {
        return { ...n, fileUrl: '#' };
      }
      return n;
    }),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(deduplicated));
  } catch (err) {
    console.warn('localStorage quota exceeded. Storing lightweight version in browser cache:', err);
    try {
      // Tier 1 fallback: strip oversized hero banners & news cover caches first, keep notice attachments intact
      const tier1: SiteData = {
        ...deduplicated,
        heroSlides: (deduplicated.heroSlides || []).map((s) => ({
          ...s,
          imageUrl:
            s.imageUrl && s.imageUrl.startsWith('data:') && s.imageUrl.length > 90000
              ? ''
              : s.imageUrl,
        })),
        newsItems: (deduplicated.newsItems || []).map((item) => ({
          ...item,
          imageUrl:
            item.imageUrl && item.imageUrl.startsWith('data:') && item.imageUrl.length > 150000
              ? ''
              : item.imageUrl,
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tier1));
    } catch {
      try {
        // Tier 2 fallback: also trim huge inline notice data URLs in localStorage only (keep latest notices' attachments when small)
        const tier2: SiteData = {
          ...deduplicated,
          heroSlides: (deduplicated.heroSlides || []).map((s) => ({
            ...s,
            imageUrl:
              s.imageUrl && s.imageUrl.startsWith('data:') && s.imageUrl.length > 40000
                ? ''
                : s.imageUrl,
          })),
          newsItems: (deduplicated.newsItems || []).map((item) => ({
            ...item,
            imageUrl:
              item.imageUrl && item.imageUrl.startsWith('data:') && item.imageUrl.length > 60000
                ? ''
                : item.imageUrl,
            croppedImageUrl:
              item.croppedImageUrl && item.croppedImageUrl.startsWith('data:') && item.croppedImageUrl.length > 60000
                ? ''
                : item.croppedImageUrl,
          })),
          collegeNotices: (deduplicated.collegeNotices || []).map((n) => ({
            ...n,
            fileUrl:
              n.fileUrl && n.fileUrl.startsWith('data:') && n.fileUrl.length > 40000
                ? '#'
                : n.fileUrl,
            attachments: (n.attachments || []).map((a) => {
              if (a.url && a.url.startsWith('data:') && a.url.length > 120000) {
                return { ...a, url: '#' };
              }
              return a;
            }),
          })),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tier2));
      } catch (innerErr) {
        console.error('Failed to save to localStorage even with lightweight data:', innerErr);
      }
    }
  }
}

function mergeParsedSiteData(parsed: Record<string, any>): SiteData {
  return {
    ...initialSiteData,
    ...parsed,
    generalSettings: {
      ...initialSiteData.generalSettings,
      ...(parsed.generalSettings || {}),
    },
    aboutText: {
      ...initialSiteData.aboutText,
      ...(parsed.aboutText || {}),
    },
    missionSection: {
      ...initialSiteData.missionSection,
      ...(parsed.missionSection || {}),
      programs: Array.isArray(parsed.missionSection?.programs)
        ? parsed.missionSection.programs
        : [],
    },
    presidentInfo: {
      ...initialSiteData.presidentInfo,
      ...(parsed.presidentInfo || {}),
    },
    heroSlides: Array.isArray(parsed.heroSlides) ? parsed.heroSlides : [],
    collegeNotices: Array.isArray(parsed.collegeNotices)
      ? sortItemsByDate(parsed.collegeNotices)
      : [],
    newsItems: Array.isArray(parsed.newsItems)
      ? sortItemsByDate(parsed.newsItems)
      : [],
    campusTabs: Array.isArray(parsed.campusTabs) ? parsed.campusTabs : [],
    committeeMembers: (Array.isArray(parsed.committeeMembers)
      ? parsed.committeeMembers
      : []
    ).map((m: any) => ({
      ...m,
      isHidden: !!m.isHidden,
    })),
    hideCommitteeSection: parsed.hideCommitteeSection ?? false,
    supporterSubmissions: Array.isArray(parsed.supporterSubmissions)
      ? parsed.supporterSubmissions
      : [],
    scholarshipSubmissions: Array.isArray(parsed.scholarshipSubmissions)
      ? parsed.scholarshipSubmissions
      : [],
    contactMessages: Array.isArray(parsed.contactMessages)
      ? parsed.contactMessages
      : [],
    menuItems:
      Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0
        ? parsed.menuItems
        : initialSiteData.menuItems,
    footerLinks: Array.isArray(parsed.footerLinks)
      ? parsed.footerLinks
      : initialSiteData.footerLinks,
    customForms: Array.isArray(parsed.customForms) ? parsed.customForms : [],
    formResponses: Array.isArray(parsed.formResponses) ? parsed.formResponses : [],
    noticeCategories:
      Array.isArray(parsed.noticeCategories) && parsed.noticeCategories.length > 0
        ? parsed.noticeCategories
        : initialSiteData.noticeCategories || [],
  };
}

/**
 * Reads previously cached Firebase data from localStorage without seeding dummy content.
 * Returns null if no valid cache exists yet (e.g., first load on a new device).
 */
export function loadCachedSiteData(): SiteData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const hasMeaningfulContent =
      Boolean(parsed.generalSettings?.orgNameBn?.trim()) ||
      Boolean(parsed.generalSettings?.orgBranchBn?.trim()) ||
      (Array.isArray(parsed.heroSlides) && parsed.heroSlides.length > 0) ||
      (Array.isArray(parsed.collegeNotices) && parsed.collegeNotices.length > 0) ||
      (Array.isArray(parsed.newsItems) && parsed.newsItems.length > 0) ||
      Boolean(parsed.aboutText?.heading?.trim());

    if (!hasMeaningfulContent) {
      return null;
    }

    return mergeParsedSiteData(parsed);
  } catch (err) {
    console.error('Failed to parse cached site data from localStorage:', err);
    return null;
  }
}

export function loadSiteData(): SiteData {
  return loadCachedSiteData() || initialSiteData;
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
}

export function resetSiteData(): SiteData {
  localStorage.removeItem(STORAGE_KEY);
  syncedBaseline = null;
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
