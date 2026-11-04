export const LANGUAGES = [
  { code: 'en', label: 'English', locale: 'en-GB' },
  { code: 'zh-CN', label: '简体中文', locale: 'zh-CN' },
  { code: 'zh-TW', label: '繁體中文', locale: 'zh-TW' },
  { code: 'ja', label: '日本語', locale: 'ja-JP' },
  { code: 'ko', label: '한국어', locale: 'ko-KR' },
  { code: 'id', label: 'Bahasa Indonesia', locale: 'id-ID' },
  { code: 'ms', label: 'Bahasa Melayu', locale: 'ms-MY' },
  { code: 'th', label: 'ไทย', locale: 'th-TH' },
  { code: 'vi', label: 'Tiếng Việt', locale: 'vi-VN' },
  { code: 'fil', label: 'Filipino', locale: 'fil-PH' },
] as const;
export type LanguageCode = typeof LANGUAGES[number]['code'];
export function validLanguage(code: unknown): LanguageCode {
  return LANGUAGES.find(language => language.code === code)?.code ?? 'en';
}
export function localeFor(code: unknown) {
  return LANGUAGES.find(language => language.code === code)?.locale ?? 'en-GB';
}