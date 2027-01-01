export const TRANSLATION_TARGET_LANGUAGES = [
  { code: "pt-BR", label: "Português (Brasil)", targetName: "Brazilian Portuguese" },
  { code: "en", label: "English", targetName: "English" },
  { code: "es", label: "Español", targetName: "Spanish" },
  { code: "fr", label: "Français", targetName: "French" },
  { code: "de", label: "Deutsch", targetName: "German" },
  { code: "it", label: "Italiano", targetName: "Italian" },
  { code: "ja", label: "日本語", targetName: "Japanese" },
  { code: "ko", label: "한국어", targetName: "Korean" },
  { code: "zh-CN", label: "中文 (简体)", targetName: "Simplified Chinese" },
  { code: "zh-TW", label: "中文 (繁體)", targetName: "Traditional Chinese" },
  { code: "ru", label: "Русский", targetName: "Russian" },
  { code: "ar", label: "العربية", targetName: "Arabic" },
] as const;

export type TranslationTargetLang =
  (typeof TRANSLATION_TARGET_LANGUAGES)[number]["code"];

export function isTranslationTargetLang(
  value: string
): value is TranslationTargetLang {
  return TRANSLATION_TARGET_LANGUAGES.some(
    (language) => language.code === value
  );
}
