import type { MacroNewsItem } from '../types/terminal';

const NATIVE_INDONESIAN_SOURCES = [
  'CNBC Indonesia',
  'CNN Indonesia',
  'Detik Finance',
  'Antara Ekonomi',
  'Investing.com ID',
];

const INDONESIAN_STRONG_WORDS = new Set([
  'yang',
  'dan',
  'di',
  'ke',
  'dari',
  'untuk',
  'pada',
  'dengan',
  'akan',
  'telah',
  'sudah',
  'karena',
  'seiring',
  'setelah',
  'sebelum',
  'menjelang',
  'menguat',
  'melemah',
  'melonjak',
  'merosot',
  'turun',
  'naik',
  'harga',
  'saham',
  'pasar',
  'ekonomi',
  'suku',
  'bunga',
  'inflasi',
  'dolar',
  'emas',
  'minyak',
  'bank',
  'sentral',
  'kenaikan',
  'penurunan',
  'pemangkasan',
  'pelaku',
  'laporan',
  'terhadap',
  'dalam',
  'tidak',
  'atau',
  'oleh',
  'sebagai',
  'namun',
  'meski',
  'secara',
  'atas',
  'jika',
  'baru',
  'masih',
  'terus',
  'mulai',
  'memicu',
  'mendorong',
  'menekan',
  'sementara',
  'saat',
  'ini',
  'hari',
  'tahun',
  'bulan',
  'pekan',
  'dunia',
  'global',
  'amerika',
  'serikat',
  'rupiah',
  'ihsg',
  'kripto',
  'perdagangan',
  'investor',
  'imbal',
  'hasil',
  'obligasi',
  'resesi',
  'kebijakan',
  'moneter',
  'keputusan',
  'peringatan',
  'ancaman',
  'tarif',
  'perusahaan',
  'pemerintah',
  'menurut',
  'bahwa',
  'dapat',
  'bisa',
  'lebih',
  'tinggi',
  'rendah',
  'tengah',
]);

const ENGLISH_STRONG_WORDS = new Set([
  'the',
  'and',
  'is',
  'are',
  'was',
  'were',
  'will',
  'with',
  'for',
  'from',
  'that',
  'this',
  'amid',
  'ahead',
  'after',
  'before',
  'over',
  'under',
  'into',
  'onto',
  'stocks',
  'shares',
  'says',
  'said',
  'reports',
  'reported',
  'according',
  'prices',
  'surges',
  'falls',
  'drops',
  'gains',
  'jumps',
  'slides',
  'climbs',
  'rises',
  'expects',
  'expected',
  'weighs',
  'amidst',
  'while',
  'despite',
  'beyond',
  'about',
  'between',
  'through',
  'during',
  'because',
  'what',
  'why',
  'how',
  'here',
  'there',
  'their',
  'they',
  'these',
  'those',
  'could',
  'would',
  'should',
  'has',
  'have',
  'had',
]);

export function isNativeIndonesianFeed(source: string): boolean {
  const s = source.toLowerCase();
  return NATIVE_INDONESIAN_SOURCES.some((name) => s.includes(name.toLowerCase()));
}

/**
 * Determines whether a headline/summary is genuinely translated into Bahasa Indonesia
 * rather than remaining raw English or a half-translated phrase.
 */
export function isLikelyIndonesianText(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  const words = clean
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return false;

  let idHits = 0;
  let enHits = 0;
  for (const w of words) {
    if (INDONESIAN_STRONG_WORDS.has(w)) idHits++;
    if (ENGLISH_STRONG_WORDS.has(w)) enHits++;
  }

  // Strongly Indonesian if at least 2 Indonesian function/domain words and fewer English stopwords
  if (idHits >= 2 && enHits <= 1) return true;
  if (idHits >= 3 && idHits > enHits) return true;
  // Short single/two-word titles with zero English stopwords and >= 1 Indonesian word
  if (words.length <= 4 && idHits >= 1 && enHits === 0) return true;
  return false;
}

export function mergeAndSortRealtimeNews(items: MacroNewsItem[], limit = 60): MacroNewsItem[] {
  const byKey = new Map<string, MacroNewsItem>();
  for (const item of items) {
    const normTitle = item.originalTitle.trim().toLowerCase();
    const existing = byKey.get(item.id) || Array.from(byKey.values()).find((x) => x.originalTitle.trim().toLowerCase() === normTitle);
    if (!existing) {
      byKey.set(item.id, item);
    } else if (new Date(item.publishedAt).getTime() > new Date(existing.publishedAt).getTime()) {
      byKey.set(existing.id, item);
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, limit);
}
