/**
 * Date parsing and sorting utility for Bengali and English dates.
 * Ensures that latest dates appear at the top, and older dates appear at the bottom.
 */

const BENGALI_MONTHS: Record<string, number> = {
  জানুয়ারি: 0,
  জানুয়ারী: 0,
  ফেব্রুয়ারি: 1,
  ফেব্রুয়ারী: 1,
  মার্চ: 2,
  এপ্রিল: 3,
  মে: 4,
  জুন: 5,
  জুলাই: 6,
  আগস্ট: 7,
  অগাস্ট: 7,
  সেপ্টেম্বর: 8,
  সেপেম্বর: 8,
  সেপ্টেম্বার: 8,
  অক্টোবর: 9,
  অক্টোম্বর: 9,
  নভেম্বর: 10,
  ডিসেম্বর: 11,
  ডিসম্বর: 11,
};

const ENGLISH_MONTHS: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
};

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const BN_MONTH_NAMES = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

/**
 * Convert Bengali digits to English digits
 */
export function toEnglishDigits(str: string): string {
  if (!str) return '';
  return String(str).replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] || d);
}

/**
 * Convert English digits to Bengali digits
 */
export function toBengaliDigits(val: number | string): string {
  if (val === undefined || val === null) return '';
  return String(val).replace(/\d/g, (d) => BN_DIGITS[parseInt(d, 10)] || d);
}

/**
 * Convert YYYY-MM-DD from an HTML date picker to a nice Bengali date string
 * e.g. "2026-09-18" -> "১৮ সেপ্টেম্বর, ২০২৬"
 */
export function isoToBengaliDate(isoStr: string): string {
  if (!isoStr) return '';
  const parts = isoStr.split('-');
  if (parts.length !== 3) return isoStr;
  const year = toBengaliDigits(parts[0]);
  const monthIndex = parseInt(parts[1], 10) - 1;
  const day = toBengaliDigits(parseInt(parts[2], 10));
  const monthName = BN_MONTH_NAMES[monthIndex] || '';
  return `${day} ${monthName}, ${year}`;
}

/**
 * Convert Bengali or English date string into an ISO YYYY-MM-DD string for input[type="date"]
 */
export function parseDateToIso(dateStr: string): string {
  const ts = parseNoticeDate(dateStr);
  if (!ts) return '';
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses any Bengali or English date string into a numeric timestamp (milliseconds).
 * Supports:
 * - "১৮ সেপ্টেম্বর, ২০২৬", "১৮ই সেপ্টেম্বর ২০২৬", "সেপ্টেম্বর ১৮, ২০২৬", "১৮ সেপ্টেম্বর ২০২৬ ইং/খ্রিঃ"
 * - "2026-09-18", "2026/09/18", "2026.09.18" (ISO standard)
 * - "18/09/2026", "18-09-2026", "18.09.2026" (DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY)
 * - Bengali digits: "১৮/০৯/২০২৬", "১৮.০৯.২০২৬", "১৮-০৯-২০২৬"
 * - English month names: "18 September 2026", "18 Sep 2026", "September 18, 2026"
 * - Standard JavaScript parsable date strings
 */
export function parseNoticeDate(rawDate: string | undefined | null): number {
  if (!rawDate) return 0;
  const str = String(rawDate).trim();
  if (!str) return 0;

  // Convert any Bengali digits to English
  let normalized = toEnglishDigits(str);

  // Remove common ordinal suffixes from digits (e.g. 18th -> 18, 18ই -> 18, 1লা -> 1, 2রা -> 2, 4ঠা -> 4, 25শে -> 25)
  normalized = normalized.replace(/(\d+)(?:st|nd|rd|th|ই|লা|রা|ঠা|শে)/gi, '$1');

  // 1. Check for Bengali month names
  for (const [bnMonth, monthIndex] of Object.entries(BENGALI_MONTHS)) {
    if (str.includes(bnMonth) || normalized.includes(bnMonth)) {
      const numbers = normalized.match(/\d+/g);
      if (numbers && numbers.length >= 2) {
        let day: number;
        let year: number;
        if (numbers[0].length === 4) {
          year = parseInt(numbers[0], 10);
          day = parseInt(numbers[1], 10);
        } else {
          day = parseInt(numbers[0], 10);
          const rawYear = parseInt(numbers[numbers.length - 1], 10);
          year = rawYear < 100 ? 2000 + rawYear : rawYear;
        }
        if (!isNaN(day) && !isNaN(year) && day >= 1 && day <= 31) {
          return new Date(year, monthIndex, day).getTime();
        }
      }
    }
  }

  // 2. Check for English month names
  const lowerStr = normalized.toLowerCase();
  for (const [enMonth, monthIndex] of Object.entries(ENGLISH_MONTHS)) {
    const monthRegex = new RegExp(`\\b${enMonth}\\b`, 'i');
    if (monthRegex.test(lowerStr)) {
      const numbers = normalized.match(/\d+/g);
      if (numbers && numbers.length >= 2) {
        let day: number;
        let year: number;
        if (numbers[0].length === 4) {
          year = parseInt(numbers[0], 10);
          day = parseInt(numbers[1], 10);
        } else {
          day = parseInt(numbers[0], 10);
          const rawYear = parseInt(numbers[numbers.length - 1], 10);
          year = rawYear < 100 ? 2000 + rawYear : rawYear;
        }
        if (!isNaN(day) && !isNaN(year) && day >= 1 && day <= 31) {
          return new Date(year, monthIndex, day).getTime();
        }
      }
    }
  }

  // 3. Check YYYY-MM-DD, YYYY/MM/DD, YYYY.MM.DD (ISO standard)
  const isoMatch = normalized.match(/(?:^|[^\d])(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})(?:[^\d]|$)/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (!isNaN(year) && month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return new Date(year, month, day).getTime();
    }
  }

  // 4. Check DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY (Bangladesh & common format)
  const dmyMatch = normalized.match(/(?:^|[^\d])(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})(?:[^\d]|$)/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const rawYear = parseInt(dmyMatch[3], 10);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    if (!isNaN(day) && month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return new Date(year, month, day).getTime();
    }
  }

  // 5. Try standard JS Date.parse
  const direct = Date.parse(normalized);
  if (!isNaN(direct)) {
    return direct;
  }

  return 0;
}

/**
 * Sorts an array of items with a `date` property in DESCENDING order:
 * Latest / Newest date on TOP, Oldest date at the BOTTOM.
 */
export function sortItemsByDate<T extends { date?: string }>(items?: T[] | null): T[] {
  if (!items || !Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    const timeA = parseNoticeDate(a?.date);
    const timeB = parseNoticeDate(b?.date);

    if (timeB !== timeA) {
      return timeB - timeA; // Descending (latest first, oldest last)
    }

    // Secondary fallback: keep original relative order
    return 0;
  });
}
