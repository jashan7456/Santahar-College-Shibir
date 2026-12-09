import { SiteData } from '../types';
import { sortItemsByDate } from './dateUtils';

export interface TestResult {
  success: boolean;
  message: string;
  mode?: string;
  details?: any;
}

async function parseJsonSafe(res: Response): Promise<any | null> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }
  return res.json();
}

/**
 * Normalizes an API URL to ensure it points to the PHP endpoint
 */
export function normalizeApiUrl(url?: string): string {
  if (!url || !url.trim()) {
    // If running on custom domain or InfinityFree, default is /api.php
    return '/api.php';
  }
  let clean = url.trim();
  if (!clean.endsWith('.php') && !clean.endsWith('/')) {
    clean += '/api.php';
  } else if (clean.endsWith('/')) {
    clean += 'api.php';
  }
  return clean;
}

/**
 * Determines whether InfinityFree PHP API (/api.php) should be invoked automatically.
 * Skips relative '/api.php' calls on non-PHP serverless hosts like Vercel or AI Studio preview.
 */
export function shouldUseInfinityFreeApi(apiUrl?: string): boolean {
  if (typeof window === 'undefined') return false;
  const normalized = normalizeApiUrl(apiUrl);
  // If an explicit external PHP API URL (https://...) on a separate host is configured, allow it
  if (/^https?:\/\//i.test(normalized)) {
    try {
      const targetHost = new URL(normalized).hostname;
      if (targetHost && targetHost !== window.location.hostname) {
        return true;
      }
    } catch {
      return false;
    }
  }

  const host = window.location.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.run.app') ||
    host.endsWith('.googleusercontent.com') ||
    host === 'sgcshibir.bond' ||
    host === 'www.sgcshibir.bond'
  ) {
    return false;
  }
  return true;
}

/**
 * Tests connection to InfinityFree PHP API and MySQL database
 */
export async function testInfinityFreeConnection(
  apiUrl: string,
  credentials?: { host?: string; user?: string; pass?: string; name?: string }
): Promise<TestResult> {
  try {
    const endpoint = normalizeApiUrl(apiUrl);
    const query = new URLSearchParams({ action: 'test' });
    if (credentials?.host) query.append('host', credentials.host);
    if (credentials?.user) query.append('user', credentials.user);
    if (credentials?.pass) query.append('pass', credentials.pass);
    if (credentials?.name) query.append('name', credentials.name);

    const separator = endpoint.includes('?') ? '&' : '?';
    const res = await fetch(`${endpoint}${separator}${query.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      return {
        success: false,
        message: `HTTP ত্রুটি: সার্ভার রেসপন্স কোড ${res.status} (${res.statusText})। API URL সঠিক আছে কিনা নিশ্চিত করুন।`,
      };
    }

    const data = await parseJsonSafe(res);
    if (!data) {
      return {
        success: false,
        message: 'PHP সার্ভার সক্রিয় নয় (প্রিভিউ পরিবেশে PHP চালু থাকে না)। InfinityFree হোস্টিংয়ে আপলোড করার পর এটি কাজ করবে।',
      };
    }

    return {
      success: !!data.success,
      message: data.message || 'কানেকশন সম্পন্ন হয়েছে',
      mode: data.mode,
      details: data.details,
    };
  } catch (err: any) {
    return {
      success: false,
      message:
        err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')
          ? 'সার্ভারে সংযোগ পৌঁছাতে পারেনি (CORS বা অফলাইন বা ভুল ডোমেইন)। অনুগ্রহ করে URL যাচাই করুন।'
          : `সংযোগ ত্রুটি: ${err.message || 'অজানা ত্রুটি'}`,
    };
  }
}

/**
 * Fetches site data from InfinityFree database or JSON backup
 */
export async function fetchFromInfinityFree(apiUrl: string): Promise<SiteData | null> {
  try {
    const endpoint = normalizeApiUrl(apiUrl);
    const separator = endpoint.includes('?') ? '&' : '?';
    const res = await fetch(`${endpoint}${separator}action=get`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) return null;
    const json = await parseJsonSafe(res);
    if (json && json.success && json.data) {
      return json.data as SiteData;
    }
    return null;
  } catch (err) {
    console.warn('Failed to fetch from InfinityFree API:', err);
    return null;
  }
}

/**
 * Saves complete site data to InfinityFree MySQL & JSON storage
 */
export async function saveToInfinityFree(
  apiUrl: string,
  data: SiteData
): Promise<{ success: boolean; message: string }> {
  try {
    const endpoint = normalizeApiUrl(apiUrl);
    const separator = endpoint.includes('?') ? '&' : '?';
    const res = await fetch(`${endpoint}${separator}action=save`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      return {
        success: false,
        message: `HTTP ত্রুটি ${res.status}: ডাটা সেভ করা যায়নি`,
      };
    }

    const json = await parseJsonSafe(res);
    if (!json) {
      return {
        success: false,
        message: 'PHP সার্ভার পাওয়া যায়নি (সার্ভারে আপলোড করলে ডাটাবেজে সেভ হবে)',
      };
    }

    return {
      success: !!json.success,
      message: json.message || 'ডাটাবেজে সংরক্ষিত হয়েছে',
    };
  } catch (err: any) {
    return {
      success: false,
      message: `নেটওয়ার্ক ত্রুটি: ${err.message || 'ডাটা পাঠানো যায়নি'}`,
    };
  }
}

/**
 * Uploads a file (PDF notice, image) directly to InfinityFree PHP API (/uploads/ folder).
 * This stores the file as a real file on the server, avoiding huge Base64 strings.
 */
export async function uploadFileToInfinityFree(
  apiUrl: string,
  file: File
): Promise<{ success: boolean; url?: string; name?: string; message?: string }> {
  try {
    const endpoint = normalizeApiUrl(apiUrl);
    const separator = endpoint.includes('?') ? '&' : '?';
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(`${endpoint}${separator}action=upload`, {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      return { success: false, message: `সার্ভার রেসপন্স কোড: ${res.status}` };
    }

    const data = await parseJsonSafe(res);
    if (!data) {
      return { success: false, message: 'সার্ভার রেসপন্স সঠিক JSON নয়' };
    }
    return data;
  } catch (err: any) {
    return { success: false, message: err.message || 'আপলোড ব্যর্থ' };
  }
}

/**
 * Smartly merges remote data from InfinityFree with current local data.
 * Protects newly created local notices, news, and forms from being wiped out
 * if the remote database fetch returns an older snapshot.
 */
export function smartMergeSiteData(remote: SiteData, local?: SiteData): SiteData {
  if (!remote && local) return local;
  if (!local) return remote;

  // Merge collegeNotices: keep remote notices, and preserve any local notices
  // that were created locally and not yet synced to remote
  const remoteNoticeMap = new Map((remote.collegeNotices || []).map((n) => [n.id, n]));
  const mergedNotices = [...(remote.collegeNotices || [])];

  (local.collegeNotices || []).forEach((localNotice) => {
    if (!remoteNoticeMap.has(localNotice.id)) {
      mergedNotices.push(localNotice);
    }
  });

  // Merge newsItems
  const remoteNewsMap = new Map((remote.newsItems || []).map((n) => [n.id, n]));
  const mergedNews = [...(remote.newsItems || [])];

  (local.newsItems || []).forEach((localNews) => {
    if (!remoteNewsMap.has(localNews.id)) {
      mergedNews.push(localNews);
    }
  });

  return {
    ...remote,
    collegeNotices: sortItemsByDate(mergedNotices),
    newsItems: sortItemsByDate(mergedNews),
    // Always preserve active InfinityFree credentials
    infinityFreeConfig: {
      ...remote.infinityFreeConfig,
      ...local.infinityFreeConfig,
      dbHost: local.infinityFreeConfig?.dbHost || remote.infinityFreeConfig?.dbHost || 'sql208.infinityfree.com',
      dbUser: local.infinityFreeConfig?.dbUser || remote.infinityFreeConfig?.dbUser || 'if0_42907505',
      dbPass: local.infinityFreeConfig?.dbPass || remote.infinityFreeConfig?.dbPass || 'PSYdUgPqVgbdS',
      dbName: local.infinityFreeConfig?.dbName || remote.infinityFreeConfig?.dbName || 'if0_42907505_sgc_shibir',
    },
  };
}

/**
 * Subscribes to InfinityFree MySQL database updates across all devices.
 * Automatically loads data on startup, on tab focus, and periodically.
 */
export function subscribeToInfinityFreeSiteData(
  apiUrl: string,
  onDataLoaded: (data: SiteData) => void,
  initialLocalData?: SiteData,
  getLocalData?: () => SiteData
): () => void {
  let isMounted = true;
  let lastKnownJson = '';

  const sync = async () => {
    try {
      const remoteData = await fetchFromInfinityFree(apiUrl);
      if (!isMounted) return;

      if (remoteData) {
        // Safe merge with local state so newly added notices are never wiped out
        const localData = getLocalData ? getLocalData() : initialLocalData;
        const merged = smartMergeSiteData(remoteData, localData);
        const jsonStr = JSON.stringify(merged);
        if (jsonStr !== lastKnownJson) {
          lastKnownJson = jsonStr;
          onDataLoaded(merged);
        }
      } else if (initialLocalData) {
        // If InfinityFree database is currently empty, seed it with current site data
        saveToInfinityFree(apiUrl, initialLocalData).catch(() => {});
      }
    } catch (e) {
      console.warn('InfinityFree sync fetch error:', e);
    }
  };

  // Immediate sync on load
  sync();

  // Sync when window becomes active/focused
  const handleFocus = () => {
    sync();
  };
  window.addEventListener('focus', handleFocus);

  // Periodic poll every 20 seconds for cross-device live updates
  const intervalId = setInterval(sync, 20000);

  return () => {
    isMounted = false;
    window.removeEventListener('focus', handleFocus);
    clearInterval(intervalId);
  };
}

/**
 * Generates ready-to-copy db_config.php code for the user
 */
export function generatePhpConfigSnippet(config: {
  dbHost: string;
  dbUser: string;
  dbPass: string;
  dbName: string;
}): string {
  return `<?php
// =============================================================================
// সরকারি সান্তাহার কলেজ ছাত্রশিবির - InfinityFree MySQL Configuration
// =============================================================================
// এই কোডটি কপি করে InfinityFree 'htdocs' ফোল্ডারের ভেতরে 'db_config.php'
// নামে সংরক্ষণ করুন (অথবা api.php ফাইলের শুরুতে বসিয়ে দিন)।
// =============================================================================
defined('SGC_SECURE') or die('Restricted access');

\$db_host = '${config.dbHost.replace(/'/g, "\\'")}';
\$db_user = '${config.dbUser.replace(/'/g, "\\'")}';
\$db_pass = '${config.dbPass.replace(/'/g, "\\'")}';
\$db_name = '${config.dbName.replace(/'/g, "\\'")}';
`;
}
