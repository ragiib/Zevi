import IntlMessageFormat from 'intl-messageformat';
import bnMessages from './messages/bn.json';
import enMessages from './messages/en.json';

export const DEFAULT_LOCALE = 'bn' as const;
export const SUPPORTED_LOCALES = ['bn', 'en'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export type MessagesSchema = typeof bnMessages;

type NestedKeyOf<Obj extends Record<string, unknown>> = {
  [Key in keyof Obj & string]: Obj[Key] extends Record<string, unknown>
    ? `${Key}.${NestedKeyOf<Obj[Key]>}`
    : Key;
}[keyof Obj & string];

export type TranslationKey = NestedKeyOf<MessagesSchema>;
export type TranslationParams = Record<string, string | number | boolean | Date>;

const MESSAGES_BY_LOCALE: Record<Locale, MessagesSchema> = {
  bn: bnMessages,
  en: enMessages,
};

const ICU_LOCALE_BY_LOCALE: Record<Locale, string> = {
  // ARCHITECTURE.md §12: Bengali uses Western (Latin) numerals by default.
  bn: 'bn-u-nu-latn',
  en: 'en',
};

const formatterCache = new Map<string, IntlMessageFormat>();

function resolveTemplate(locale: Locale, key: TranslationKey): string {
  const parts = key.split('.');
  let current: unknown = MESSAGES_BY_LOCALE[locale];
  for (const part of parts) {
    if (typeof current !== 'object' || current === null || !(part in current)) {
      throw new Error(`Missing i18n key "${key}" for locale "${locale}"`);
    }
    current = (current as Record<string, unknown>)[part];
  }
  if (typeof current !== 'string') {
    throw new Error(`i18n key "${key}" for locale "${locale}" does not resolve to a string`);
  }
  return current;
}

/**
 * Translates a typed message key using ICU MessageFormat (plurals + parameters).
 * Defaults to Bengali (`bn`) per AGENTS.md §8 and PRD §4.
 */
export function t(
  key: TranslationKey,
  params?: TranslationParams,
  locale: Locale = DEFAULT_LOCALE,
): string {
  const cacheKey = `${locale}:${key}`;
  let formatter = formatterCache.get(cacheKey);
  if (!formatter) {
    const template = resolveTemplate(locale, key);
    formatter = new IntlMessageFormat(template, ICU_LOCALE_BY_LOCALE[locale]);
    formatterCache.set(cacheKey, formatter);
  }
  const formatted = formatter.format(params);
  return Array.isArray(formatted) ? formatted.join('') : String(formatted);
}

export { bnMessages, enMessages };
