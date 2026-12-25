import type { ReportLanguage } from './types';

export interface LanguageMeta {
  code: ReportLanguage;
  englishName: string;
  nativeName: string;
  script: string;
  googleFontFamily: string | null; // null means already loaded in index.html or system fallback
  fontFamilyName: string; // CSS font-family token
  sampleChars: string; // Used to warm document.fonts.load for PDF rasterization
  isIndian: boolean;
}

export const SUPPORTED_LANGUAGES: ReadonlyArray<LanguageMeta> = [
  {
    code: 'en',
    englishName: 'English',
    nativeName: 'English',
    script: 'Latin',
    googleFontFamily: null,
    fontFamilyName: 'DM Sans',
    sampleChars: 'Sidereal',
    isIndian: false,
  },
  {
    code: 'hi',
    englishName: 'Hindi',
    nativeName: 'हिन्दी',
    script: 'Devanagari',
    googleFontFamily: 'Noto+Sans+Devanagari:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Devanagari',
    sampleChars: 'जन्म कुंडली ग्रह दशा',
    isIndian: true,
  },
  {
    code: 'bn',
    englishName: 'Bengali',
    nativeName: 'বাংলা',
    script: 'Bengali',
    googleFontFamily: 'Noto+Sans+Bengali:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Bengali',
    sampleChars: 'জন্ম কোষ্ঠী গ্রহ দশা',
    isIndian: true,
  },
  {
    code: 'ta',
    englishName: 'Tamil',
    nativeName: 'தமிழ்',
    script: 'Tamil',
    googleFontFamily: 'Noto+Sans+Tamil:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Tamil',
    sampleChars: 'ஜாதகம் கிரகம் தசா',
    isIndian: true,
  },
  {
    code: 'te',
    englishName: 'Telugu',
    nativeName: 'తెలుగు',
    script: 'Telugu',
    googleFontFamily: 'Noto+Sans+Telugu:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Telugu',
    sampleChars: 'జాతకం గ్రహం దశ',
    isIndian: true,
  },
  {
    code: 'mr',
    englishName: 'Marathi',
    nativeName: 'मराठी',
    script: 'Devanagari',
    googleFontFamily: 'Noto+Sans+Devanagari:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Devanagari',
    sampleChars: 'जन्मकुंडली ग्रह दशा',
    isIndian: true,
  },
  {
    code: 'gu',
    englishName: 'Gujarati',
    nativeName: 'ગુજરાતી',
    script: 'Gujarati',
    googleFontFamily: 'Noto+Sans+Gujarati:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Gujarati',
    sampleChars: 'જન્મ કુંડળી ગ્રહ દશા',
    isIndian: true,
  },
  {
    code: 'kn',
    englishName: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    script: 'Kannada',
    googleFontFamily: 'Noto+Sans+Kannada:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Kannada',
    sampleChars: 'ಜಾತಕ ಗ್ರಹ ದಶಾ',
    isIndian: true,
  },
  {
    code: 'ml',
    englishName: 'Malayalam',
    nativeName: 'മലയാളം',
    script: 'Malayalam',
    googleFontFamily: 'Noto+Sans+Malayalam:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Malayalam',
    sampleChars: 'ജാതകം ഗ്രഹം ദശ',
    isIndian: true,
  },
  {
    code: 'pa',
    englishName: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    script: 'Gurmukhi',
    googleFontFamily: 'Noto+Sans+Gurmukhi:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Gurmukhi',
    sampleChars: 'ਜਨਮ ਕੁੰਡਲੀ ਗ੍ਰਹਿ ਦਸ਼ਾ',
    isIndian: true,
  },
  {
    code: 'or',
    englishName: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    script: 'Odia',
    googleFontFamily: 'Noto+Sans+Oriya:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Oriya',
    sampleChars: 'ଜାତକ ଗ୍ରହ ଦଶା',
    isIndian: true,
  },
  {
    code: 'sa',
    englishName: 'Sanskrit',
    nativeName: 'संस्कृतम्',
    script: 'Devanagari',
    googleFontFamily: 'Noto+Sans+Devanagari:wght@400;500;600;700',
    fontFamilyName: 'Noto Sans Devanagari',
    sampleChars: 'जन्मपत्रिका ग्रहदशा',
    isIndian: true,
  },
];

const LANGUAGE_MAP: Record<ReportLanguage, LanguageMeta> = SUPPORTED_LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<ReportLanguage, LanguageMeta>
);

export function getLanguageMeta(lang: ReportLanguage): LanguageMeta {
  return LANGUAGE_MAP[lang] ?? LANGUAGE_MAP.en;
}

export function getFontStackForLanguage(lang: ReportLanguage): string {
  const meta = getLanguageMeta(lang);
  if (meta.code === 'en') {
    return '"DM Sans", "Noto Sans Devanagari", system-ui, sans-serif';
  }
  if (meta.fontFamilyName === 'Noto Sans Devanagari') {
    return '"DM Sans", "Noto Sans Devanagari", system-ui, sans-serif';
  }
  return `"DM Sans", "${meta.fontFamilyName}", "Noto Sans Devanagari", system-ui, sans-serif`;
}

export function getGoogleFontsUrlForLanguage(lang: ReportLanguage): string {
  const meta = getLanguageMeta(lang);
  const families = new Set<string>([
    'DM+Sans:wght@400;500;600;700',
    'JetBrains+Mono:wght@400;500;600',
    'Noto+Sans+Devanagari:wght@400;500;600;700',
  ]);
  if (meta.googleFontFamily) {
    families.add(meta.googleFontFamily);
  }
  const query = Array.from(families)
    .map((f) => `family=${f}`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

const fontLoadPromises = new Map<string, Promise<void>>();

/**
 * Dynamically injects the Google Font stylesheet for an Indian script if not already present,
 * and waits for the font faces to finish downloading so previews and PDF exports render cleanly.
 */
export async function ensureLanguageFontLoaded(lang: ReportLanguage): Promise<void> {
  if (typeof document === 'undefined') return;
  const meta = getLanguageMeta(lang);
  if (!meta.googleFontFamily) return;

  const existingPromise = fontLoadPromises.get(meta.fontFamilyName);
  if (existingPromise) {
    return existingPromise;
  }

  const href = `https://fonts.googleapis.com/css2?family=${meta.googleFontFamily}&display=swap`;
  const alreadyLinked = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')
  ).some((link) => link.href.includes(meta.googleFontFamily!.split(':')[0]));

  const loader = (async () => {
    if (!alreadyLinked) {
      await new Promise<void>((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.crossOrigin = 'anonymous';
        link.dataset.siderealFont = meta.fontFamilyName;
        const done = () => resolve();
        link.addEventListener('load', done, { once: true });
        link.addEventListener('error', done, { once: true });
        window.setTimeout(done, 4500);
        document.head.appendChild(link);
      });
    }

    if ('fonts' in document) {
      try {
        await Promise.allSettled([
          document.fonts.load(`400 14px "${meta.fontFamilyName}"`, meta.sampleChars),
          document.fonts.load(`600 14px "${meta.fontFamilyName}"`, meta.sampleChars),
          document.fonts.load(`700 16px "${meta.fontFamilyName}"`, meta.sampleChars),
        ]);
        await document.fonts.ready;
      } catch {
        // Proceed with fallback system font if font loading fails
      }
    }
  })();

  fontLoadPromises.set(meta.fontFamilyName, loader);
  return loader;
}
