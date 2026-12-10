import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  limit,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  SiteData,
  CollegeNotice,
  NewsItem,
  CustomForm,
  FormResponse,
  SupporterSubmission,
  ScholarshipSubmission,
  ContactMessage,
  NoticeAttachment,
  HeroSlide,
} from '../types';
import { sortItemsByDate } from './dateUtils';

const SETTINGS_DOC_ID = 'global';
const MAX_INLINE_DATA_CHARS = 420_000;
const CHUNK_CHAR_SIZE = 380_000;

// In-memory cache for reassembled chunked files
const chunkUrlCache = new Map<string, string>();

function isPermissionError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('permission') || msg.includes('PERMISSION_DENIED');
}

export function stripUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return obj;
}

/**
 * Compresses large image Data URLs cleanly so documents stay well under Firestore's 1MB limit.
 */
async function compressImageDataUrlIfLarge(
  dataUrl: string,
  maxChars = MAX_INLINE_DATA_CHARS
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.length <= maxChars) {
    return dataUrl;
  }
  // SVG cannot be raster-compressed reliably without losing vector fidelity; skip if small enough
  if (dataUrl.startsWith('data:image/svg')) {
    return dataUrl;
  }
  if (typeof document === 'undefined') return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        // Fill solid white background so transparent PNGs never get black backgrounds in JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let compressed = canvas.toDataURL('image/jpeg', 0.84);
        if (compressed.length > maxChars) {
          compressed = canvas.toDataURL('image/jpeg', 0.72);
        }
        if (compressed.length > maxChars) {
          compressed = canvas.toDataURL('image/jpeg', 0.58);
        }
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 110);
  return cleaned || `doc_${Date.now()}`;
}

function shortContentHash(str: string): string {
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(str.length / 256));
  for (let i = 0; i < str.length; i += step) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Splits a large data URL into Firestore file_chunks documents and returns a chunked:// pointer URI.
 */
async function uploadAttachmentChunks(
  fileId: string,
  dataUrl: string
): Promise<string> {
  const safeFileId = sanitizeDocId(fileId);
  const commaIdx = dataUrl.indexOf(',');
  const header = commaIdx > -1 ? dataUrl.slice(0, commaIdx + 1) : 'data:application/pdf;base64,';
  const mimeMatch = header.match(/data:([^;]+);/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'application/pdf';
  const payload = commaIdx > -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  const totalChunks = Math.ceil(payload.length / CHUNK_CHAR_SIZE);

  // Commit in batches of up to 5 chunks to stay well under Firestore request limits
  for (let start = 0; start < totalChunks; start += 5) {
    const batch = writeBatch(db);
    const end = Math.min(totalChunks, start + 5);
    for (let i = start; i < end; i++) {
      const slice = payload.slice(i * CHUNK_CHAR_SIZE, (i + 1) * CHUNK_CHAR_SIZE);
      const chunkId = `${safeFileId}_p${i}`;
      batch.set(doc(db, 'file_chunks', chunkId), {
        fileId: safeFileId,
        index: i,
        total: totalChunks,
        mimeType,
        data: slice,
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      if (isPermissionError(err)) {
        handleFirestoreError(err, OperationType.WRITE, `file_chunks/${safeFileId}`);
      }
      throw err;
    }
  }

  const pointer = `chunked://${safeFileId}?chunks=${totalChunks}&mime=${encodeURIComponent(mimeType)}`;
  chunkUrlCache.set(pointer, dataUrl);
  return pointer;
}

/**
 * Reassembles a chunked:// URI back into a full data URL (cached in memory).
 */
export async function resolveChunkedUrl(url: string): Promise<string> {
  if (!url || !url.startsWith('chunked://')) return url;

  const cached = chunkUrlCache.get(url);
  if (cached) return cached;

  try {
    const withoutScheme = url.replace('chunked://', '');
    const [fileIdPart, queryPart] = withoutScheme.split('?');
    const params = new URLSearchParams(queryPart || '');
    const total = Number(params.get('chunks') || '0');
    const mimeType = params.get('mime') || 'application/pdf';

    if (!fileIdPart || total <= 0) return url;

    const chunkPromises = Array.from({ length: total }, (_, idx) => {
      const chunkId = `${fileIdPart}_p${idx}`;
      return getDoc(doc(db, 'file_chunks', chunkId));
    });

    const snapshots = await Promise.all(chunkPromises);
    let combined = '';
    for (let idx = 0; idx < snapshots.length; idx++) {
      const snap = snapshots[idx];
      if (!snap.exists()) {
        throw new Error(`Missing chunk ${fileIdPart}_p${idx}`);
      }
      combined += snap.data().data || '';
    }

    const fullDataUrl = `data:${mimeType};base64,${combined}`;
    chunkUrlCache.set(url, fullDataUrl);
    return fullDataUrl;
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.GET, 'file_chunks');
    }
    console.warn('Could not resolve chunked attachment:', err);
    return url;
  }
}

const NOTICE_CHUNK_THRESHOLD = 160_000;

async function prepareNoticeForFirestore(notice: CollegeNotice): Promise<CollegeNotice> {
  const updatedAttachments: NoticeAttachment[] = [];
  let updatedPrimaryFileUrl = notice.fileUrl || '#';

  for (let i = 0; i < (notice.attachments || []).length; i++) {
    const att = notice.attachments![i];
    if (att.url && att.url.startsWith('data:') && att.url.length > NOTICE_CHUNK_THRESHOLD) {
      let processedUrl = att.url;
      if (att.url.startsWith('data:image/')) {
        processedUrl = await compressImageDataUrlIfLarge(att.url, 360_000);
      }
      // Always store large notice images/PDFs in file_chunks with content hash so multi-attachment notices never hit Firestore's 1MB limit
      if (processedUrl.length > NOTICE_CHUNK_THRESHOLD) {
        const chunkFileId = `${notice.id}_${att.id || i}_${shortContentHash(processedUrl)}`;
        const chunkPointer = await uploadAttachmentChunks(chunkFileId, processedUrl);
        if (updatedPrimaryFileUrl === att.url) {
          updatedPrimaryFileUrl = chunkPointer;
        }
        updatedAttachments.push({ ...att, url: chunkPointer });
      } else {
        if (updatedPrimaryFileUrl === att.url) {
          updatedPrimaryFileUrl = processedUrl;
        }
        updatedAttachments.push({ ...att, url: processedUrl });
      }
    } else {
      updatedAttachments.push(att);
    }
  }

  // Avoid storing duplicate inline base64 data inside notice.fileUrl if attachments[0] already holds it
  if (updatedAttachments.length > 0 && updatedAttachments[0].url && updatedAttachments[0].url !== '#') {
    updatedPrimaryFileUrl = updatedAttachments[0].url;
  } else if (
    updatedPrimaryFileUrl &&
    updatedPrimaryFileUrl.startsWith('data:') &&
    updatedPrimaryFileUrl.length > NOTICE_CHUNK_THRESHOLD
  ) {
    let processedPrimary = updatedPrimaryFileUrl;
    if (processedPrimary.startsWith('data:image/')) {
      processedPrimary = await compressImageDataUrlIfLarge(processedPrimary, 360_000);
    }
    if (processedPrimary.length > NOTICE_CHUNK_THRESHOLD) {
      updatedPrimaryFileUrl = await uploadAttachmentChunks(
        `${notice.id}_main_${shortContentHash(processedPrimary)}`,
        processedPrimary
      );
    } else {
      updatedPrimaryFileUrl = processedPrimary;
    }
  }

  return stripUndefined({
    ...notice,
    fileUrl: updatedPrimaryFileUrl,
    attachments: updatedAttachments,
  });
}

async function prepareNewsForFirestore(news: NewsItem): Promise<NewsItem> {
  const imageUrl = news.imageUrl
    ? await compressImageDataUrlIfLarge(news.imageUrl, 360_000)
    : news.imageUrl;
  const croppedImageUrl = news.croppedImageUrl
    ? await compressImageDataUrlIfLarge(news.croppedImageUrl, 220_000)
    : news.croppedImageUrl;

  return stripUndefined({
    ...news,
    imageUrl,
    croppedImageUrl,
  });
}

function buildSettingsPayload(data: SiteData): Record<string, any> {
  return stripUndefined({
    generalSettings: data.generalSettings,
    aboutText: data.aboutText,
    missionSection: data.missionSection,
    presidentInfo: data.presidentInfo,
    heroSlides: data.heroSlides,
    campusTabs: data.campusTabs,
    committeeMembers: data.committeeMembers,
    menuItems: data.menuItems,
    footerLinks: data.footerLinks,
    noticeCategories: data.noticeCategories || [],
    hideCommitteeSection: !!data.hideCommitteeSection,
    adminPasswordHash: data.adminPasswordHash || '',
    updatedAt: new Date().toISOString(),
  });
}

async function prepareHeroSlidesForFirestore(slides: HeroSlide[] = []): Promise<HeroSlide[]> {
  return Promise.all(
    slides.map(async (slide, idx) => {
      const imgUrl = slide.imageUrl || '';
      if (imgUrl && imgUrl.startsWith('data:image/') && imgUrl.length > 80_000) {
        const processed = await compressImageDataUrlIfLarge(imgUrl, MAX_INLINE_DATA_CHARS);
        const fileId = `hb_${sanitizeDocId(slide.id || String(idx))}_${shortContentHash(processed)}`;
        const chunkPointer = await uploadAttachmentChunks(fileId, processed);
        return stripUndefined({ ...slide, imageUrl: chunkPointer });
      }
      return stripUndefined(slide);
    })
  );
}

async function resolveHeroSlidesFromFirestore(slides: HeroSlide[] = []): Promise<HeroSlide[]> {
  return Promise.all(
    slides.map(async (slide) => {
      let resolvedImg = slide.imageUrl || '';
      if (resolvedImg.startsWith('chunked://')) {
        resolvedImg = await resolveChunkedUrl(resolvedImg);
      }
      return {
        ...slide,
        imageUrl: resolvedImg,
      };
    })
  );
}

export async function syncSiteSettingsToFirestore(data: SiteData): Promise<void> {
  const path = `site_settings/${SETTINGS_DOC_ID}`;
  try {
    // Compress any oversized base64 images inside settings & chunk large hero cover banners
    const compressedHeroSlides = await prepareHeroSlidesForFirestore(data.heroSlides || []);
    const compressedPresident = {
      ...data.presidentInfo,
      photoUrl: await compressImageDataUrlIfLarge(data.presidentInfo.photoUrl || '', 250_000),
    };
    const compressedMembers = await Promise.all(
      (data.committeeMembers || []).map(async (m) => ({
        ...m,
        photoUrl: m.photoUrl ? await compressImageDataUrlIfLarge(m.photoUrl, 160_000) : m.photoUrl,
      }))
    );

    const payload = buildSettingsPayload({
      ...data,
      heroSlides: compressedHeroSlides,
      presidentInfo: compressedPresident,
      committeeMembers: compressedMembers,
    });

    await setDoc(doc(db, 'site_settings', SETTINGS_DOC_ID), payload, { merge: true });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function saveNoticeToFirestore(notice: CollegeNotice): Promise<void> {
  const safeId = sanitizeDocId(notice.id);
  const path = `college_notices/${safeId}`;
  try {
    const prepared = await prepareNoticeForFirestore(notice);
    await setDoc(doc(db, 'college_notices', safeId), {
      ...prepared,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function deleteNoticeFromFirestore(noticeId: string): Promise<void> {
  const safeId = sanitizeDocId(noticeId);
  const path = `college_notices/${safeId}`;
  try {
    await deleteDoc(doc(db, 'college_notices', safeId));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    throw err;
  }
}

export async function saveNewsToFirestore(news: NewsItem): Promise<void> {
  const safeId = sanitizeDocId(news.id);
  const path = `news_items/${safeId}`;
  try {
    const prepared = await prepareNewsForFirestore(news);
    await setDoc(doc(db, 'news_items', safeId), prepared);
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function fetchNewsByIdFromFirestore(newsId: string): Promise<NewsItem | null> {
  const safeId = sanitizeDocId(newsId);
  const path = `news_items/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'news_items', safeId));
    if (!snap.exists()) return null;
    return snap.data() as NewsItem;
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.GET, path);
    }
    console.warn('Could not fetch single news item from Firestore:', err);
    return null;
  }
}

export async function deleteNewsFromFirestore(newsId: string): Promise<void> {
  const safeId = sanitizeDocId(newsId);
  const path = `news_items/${safeId}`;
  try {
    await deleteDoc(doc(db, 'news_items', safeId));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    throw err;
  }
}

export async function saveCustomFormToFirestore(form: CustomForm): Promise<void> {
  const safeId = sanitizeDocId(form.id);
  const path = `custom_forms/${safeId}`;
  try {
    const prepared = stripUndefined({
      ...form,
      coverPhotoUrl: form.coverPhotoUrl
        ? await compressImageDataUrlIfLarge(form.coverPhotoUrl, 300_000)
        : form.coverPhotoUrl,
    });
    await setDoc(doc(db, 'custom_forms', safeId), prepared);
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function deleteCustomFormFromFirestore(formId: string): Promise<void> {
  const safeId = sanitizeDocId(formId);
  const path = `custom_forms/${safeId}`;
  try {
    await deleteDoc(doc(db, 'custom_forms', safeId));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    throw err;
  }
}

export async function saveFormResponseToFirestore(resp: FormResponse): Promise<void> {
  const safeId = sanitizeDocId(resp.id);
  const path = `form_responses/${safeId}`;
  try {
    await setDoc(doc(db, 'form_responses', safeId), stripUndefined(resp));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function deleteFormResponseFromFirestore(respId: string): Promise<void> {
  const safeId = sanitizeDocId(respId);
  try {
    await deleteDoc(doc(db, 'form_responses', safeId));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, `form_responses/${safeId}`);
    }
    throw err;
  }
}

export async function saveSupporterSubmissionToFirestore(sub: SupporterSubmission): Promise<void> {
  const safeId = sanitizeDocId(sub.id);
  const path = `supporter_submissions/${safeId}`;
  try {
    await setDoc(doc(db, 'supporter_submissions', safeId), stripUndefined(sub));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function saveScholarshipSubmissionToFirestore(sch: ScholarshipSubmission): Promise<void> {
  const safeId = sanitizeDocId(sch.id);
  const path = `scholarship_submissions/${safeId}`;
  try {
    await setDoc(doc(db, 'scholarship_submissions', safeId), stripUndefined(sch));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function saveContactMessageToFirestore(msg: ContactMessage): Promise<void> {
  const safeId = sanitizeDocId(msg.id);
  const path = `contact_messages/${safeId}`;
  try {
    await setDoc(doc(db, 'contact_messages', safeId), stripUndefined(msg));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    throw err;
  }
}

export async function deleteContactMessageFromFirestore(msgId: string): Promise<void> {
  const safeId = sanitizeDocId(msgId);
  try {
    await deleteDoc(doc(db, 'contact_messages', safeId));
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.DELETE, `contact_messages/${safeId}`);
    }
    throw err;
  }
}

/**
 * Diffs previous and next SiteData so only modified/added/deleted records are written to Firestore.
 */
export async function syncDiffToFirestore(prev: SiteData | null, next: SiteData): Promise<void> {
  if (!prev) {
    await syncAllSiteDataToFirestore(next);
    return;
  }

  const tasks: Promise<void>[] = [];

  // 1. Check settings slice
  const settingsChanged =
    JSON.stringify(prev.generalSettings) !== JSON.stringify(next.generalSettings) ||
    JSON.stringify(prev.aboutText) !== JSON.stringify(next.aboutText) ||
    JSON.stringify(prev.missionSection) !== JSON.stringify(next.missionSection) ||
    JSON.stringify(prev.presidentInfo) !== JSON.stringify(next.presidentInfo) ||
    JSON.stringify(prev.heroSlides) !== JSON.stringify(next.heroSlides) ||
    JSON.stringify(prev.campusTabs) !== JSON.stringify(next.campusTabs) ||
    JSON.stringify(prev.committeeMembers) !== JSON.stringify(next.committeeMembers) ||
    JSON.stringify(prev.menuItems) !== JSON.stringify(next.menuItems) ||
    JSON.stringify(prev.footerLinks) !== JSON.stringify(next.footerLinks) ||
    JSON.stringify(prev.noticeCategories) !== JSON.stringify(next.noticeCategories) ||
    prev.hideCommitteeSection !== next.hideCommitteeSection ||
    prev.adminPasswordHash !== next.adminPasswordHash;

  if (settingsChanged) {
    tasks.push(syncSiteSettingsToFirestore(next));
  }

  // Helper to diff collection arrays
  const syncArrayDiff = <T extends { id: string }>(
    prevArr: T[] = [],
    nextArr: T[] = [],
    onSave: (item: T) => Promise<void>,
    onDelete: (id: string) => Promise<void>
  ) => {
    const prevMap = new Map(prevArr.map((item) => [item.id, item]));
    const nextMap = new Map(nextArr.map((item) => [item.id, item]));

    for (const item of nextArr) {
      const old = prevMap.get(item.id);
      if (!old || JSON.stringify(old) !== JSON.stringify(item)) {
        tasks.push(onSave(item));
      }
    }
    for (const old of prevArr) {
      if (!nextMap.has(old.id)) {
        tasks.push(onDelete(old.id));
      }
    }
  };

  syncArrayDiff(prev.collegeNotices, next.collegeNotices, saveNoticeToFirestore, deleteNoticeFromFirestore);
  syncArrayDiff(prev.newsItems, next.newsItems, saveNewsToFirestore, deleteNewsFromFirestore);
  syncArrayDiff(prev.customForms, next.customForms, saveCustomFormToFirestore, deleteCustomFormFromFirestore);
  syncArrayDiff(prev.formResponses, next.formResponses, saveFormResponseToFirestore, deleteFormResponseFromFirestore);
  syncArrayDiff(prev.supporterSubmissions, next.supporterSubmissions, saveSupporterSubmissionToFirestore, async () => {});
  syncArrayDiff(prev.scholarshipSubmissions, next.scholarshipSubmissions, saveScholarshipSubmissionToFirestore, async () => {});
  syncArrayDiff(prev.contactMessages, next.contactMessages, saveContactMessageToFirestore, deleteContactMessageFromFirestore);

  await Promise.all(tasks);
}

/**
 * Full upload of complete SiteData to Firestore (initial seed or manual sync).
 */
export async function syncAllSiteDataToFirestore(data: SiteData): Promise<void> {
  await syncSiteSettingsToFirestore(data);
  await Promise.all([
    ...(data.collegeNotices || []).map((n) => saveNoticeToFirestore(n)),
    ...(data.newsItems || []).map((n) => saveNewsToFirestore(n)),
    ...(data.customForms || []).map((f) => saveCustomFormToFirestore(f)),
    ...(data.formResponses || []).map((r) => saveFormResponseToFirestore(r)),
    ...(data.supporterSubmissions || []).map((s) => saveSupporterSubmissionToFirestore(s)),
    ...(data.scholarshipSubmissions || []).map((s) => saveScholarshipSubmissionToFirestore(s)),
    ...(data.contactMessages || []).map((m) => saveContactMessageToFirestore(m)),
  ]);
}

/**
 * Loads all website content from Firebase Firestore in parallel for fastest cold-start performance.
 */
export async function loadSiteDataFromFirestore(fallback: SiteData): Promise<SiteData | null> {
  try {
    const [
      settingsSnap,
      noticesSnap,
      newsSnap,
      formsSnap,
      responsesSnap,
      supportersSnap,
      scholarshipsSnap,
      messagesSnap,
    ] = await Promise.all([
      getDoc(doc(db, 'site_settings', SETTINGS_DOC_ID)),
      getDocs(query(collection(db, 'college_notices'), limit(100))),
      getDocs(query(collection(db, 'news_items'), limit(100))),
      getDocs(query(collection(db, 'custom_forms'), limit(50))),
      getDocs(query(collection(db, 'form_responses'), limit(200))),
      getDocs(query(collection(db, 'supporter_submissions'), limit(200))),
      getDocs(query(collection(db, 'scholarship_submissions'), limit(200))),
      getDocs(query(collection(db, 'contact_messages'), limit(200))),
    ]);

    if (
      !settingsSnap.exists() &&
      noticesSnap.empty &&
      newsSnap.empty &&
      formsSnap.empty
    ) {
      return fallback;
    }

    const settingsData = settingsSnap.data() || {};

    const collegeNotices = sortItemsByDate(
      noticesSnap.docs.map((d) => d.data() as CollegeNotice)
    );
    const newsItems = sortItemsByDate(
      newsSnap.docs.map((d) => d.data() as NewsItem)
    );
    const customForms = formsSnap.docs.map((d) => d.data() as CustomForm);
    const formResponses = responsesSnap.docs.map((d) => d.data() as FormResponse);
    const supporterSubmissions = supportersSnap.docs.map((d) => d.data() as SupporterSubmission);
    const scholarshipSubmissions = scholarshipsSnap.docs.map((d) => d.data() as ScholarshipSubmission);
    const contactMessages = messagesSnap.docs.map((d) => d.data() as ContactMessage);

    const rawHeroSlides = Array.isArray(settingsData.heroSlides)
      ? (settingsData.heroSlides as HeroSlide[])
      : fallback.heroSlides;
    const resolvedHeroSlides = await resolveHeroSlidesFromFirestore(rawHeroSlides);

    return {
      ...fallback,
      generalSettings: {
        ...fallback.generalSettings,
        ...(settingsData.generalSettings || {}),
      },
      aboutText: {
        ...fallback.aboutText,
        ...(settingsData.aboutText || {}),
      },
      missionSection: {
        ...fallback.missionSection,
        ...(settingsData.missionSection || {}),
      },
      presidentInfo: {
        ...fallback.presidentInfo,
        ...(settingsData.presidentInfo || {}),
      },
      heroSlides: resolvedHeroSlides,
      campusTabs: Array.isArray(settingsData.campusTabs)
        ? settingsData.campusTabs
        : fallback.campusTabs,
      committeeMembers: Array.isArray(settingsData.committeeMembers)
        ? settingsData.committeeMembers
        : fallback.committeeMembers,
      menuItems: Array.isArray(settingsData.menuItems)
        ? settingsData.menuItems
        : fallback.menuItems,
      footerLinks: Array.isArray(settingsData.footerLinks)
        ? settingsData.footerLinks
        : fallback.footerLinks,
      noticeCategories:
        Array.isArray(settingsData.noticeCategories) && settingsData.noticeCategories.length > 0
          ? settingsData.noticeCategories
          : fallback.noticeCategories,
      hideCommitteeSection:
        settingsData.hideCommitteeSection ?? fallback.hideCommitteeSection ?? false,
      adminPasswordHash: settingsData.adminPasswordHash ?? fallback.adminPasswordHash,
      collegeNotices,
      newsItems,
      customForms,
      formResponses,
      supporterSubmissions,
      scholarshipSubmissions,
      contactMessages,
    };
  } catch (err) {
    if (isPermissionError(err)) {
      handleFirestoreError(err, OperationType.GET, 'site_settings/global');
    }
    console.warn('Firestore fetch unavailable, using local cache:', err);
    return null;
  }
}
