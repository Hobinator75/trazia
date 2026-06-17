import { describe, expect, it } from 'vitest';

import { SUPPORTED_LOCALES, type SupportedLocale } from '../config';
import ar from '../locales/ar.json';
import de from '../locales/de.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import itLocale from '../locales/it.json';
import ja from '../locales/ja.json';
import ko from '../locales/ko.json';
import nl from '../locales/nl.json';
import pl from '../locales/pl.json';
import pt from '../locales/pt.json';
import ru from '../locales/ru.json';
import tr from '../locales/tr.json';
import zh from '../locales/zh.json';

type AnyObject = Record<string, unknown>;

// Every offered language must have a registered bundle here. If you add a
// locale to SUPPORTED_LOCALES, add its JSON below — the picker/resource
// parity test fails otherwise.
const BUNDLES: Record<SupportedLocale, AnyObject> = {
  de,
  en,
  es,
  fr,
  it: itLocale,
  pt,
  nl,
  pl,
  tr,
  ru,
  zh,
  ja,
  ko,
  ar,
};

// i18next v4 plural suffixes (CLDR categories).
const PLURAL_SUFFIXES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
// Grammatically the quantity is fixed in these categories (n = 0 / 1 / 2),
// so a translation may drop {{count}} and spell the number out (natural in
// e.g. Arabic: "منذ سنتين" = "two years ago"). Non-count vars are still
// required everywhere.
const COUNT_OPTIONAL = new Set(['zero', 'one', 'two']);

function flatten(obj: AnyObject, prefix = ''): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      out.push(...flatten(value as AnyObject, path));
    } else {
      out.push(path);
    }
  }
  return out.sort();
}

function walk(obj: AnyObject, prefix = ''): { key: string; value: string }[] {
  const out: { key: string; value: string }[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      out.push(...walk(value as AnyObject, path));
    } else if (typeof value === 'string') {
      out.push({ key: path, value });
    }
  }
  return out;
}

function interpolationVars(value: string): Set<string> {
  const out = new Set<string>();
  const re = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(value)) !== null) out.add(m[1] ?? '');
  return out;
}

// Split a key into { base, cat } iff it ends in a plural suffix.
function splitPlural(key: string): { base: string; cat: string } | null {
  const i = key.lastIndexOf('_');
  if (i < 0) return null;
  const cat = key.slice(i + 1);
  return (PLURAL_SUFFIXES as readonly string[]).includes(cat)
    ? { base: key.slice(0, i), cat }
    : null;
}

// A reference key is a *true* plural member only when its base carries two
// or more distinct plural categories. Keys like `submode_other` (no `_one`
// sibling) are plain keys that merely end in "_other".
function pluralBases(obj: AnyObject): Set<string> {
  const cats = new Map<string, Set<string>>();
  for (const key of flatten(obj)) {
    const sp = splitPlural(key);
    if (!sp) continue;
    if (!cats.has(sp.base)) cats.set(sp.base, new Set());
    cats.get(sp.base)!.add(sp.cat);
  }
  return new Set([...cats].filter(([, s]) => s.size >= 2).map(([b]) => b));
}

const TRUE_PLURAL_BASES = pluralBases(en as AnyObject);
const isPluralMember = (key: string): boolean => {
  const sp = splitPlural(key);
  return sp !== null && TRUE_PLURAL_BASES.has(sp.base);
};

function staticKeys(obj: AnyObject): string[] {
  return flatten(obj)
    .filter((k) => !isPluralMember(k))
    .sort();
}

// Reference (en) shape, split into static keys + plural metadata.
const refStaticKeys = staticKeys(en as AnyObject);
const enWalk = new Map(walk(en as AnyObject).map((e) => [e.key, e.value]));
const refPluralVars = new Map<string, Set<string>>();
for (const base of TRUE_PLURAL_BASES) {
  refPluralVars.set(base, interpolationVars(enWalk.get(`${base}_other`) ?? ''));
}

describe('i18n reference parity (de ⇆ en)', () => {
  const deKeys = flatten(de as AnyObject);
  const enKeys = flatten(en as AnyObject);

  it('de.json and en.json expose the same key set', () => {
    const onlyInDe = deKeys.filter((k) => !enKeys.includes(k));
    const onlyInEn = enKeys.filter((k) => !deKeys.includes(k));
    expect(
      { onlyInDe, onlyInEn },
      `Reference bundles drifted. Missing in en: ${onlyInDe.join(', ')}. Missing in de: ${onlyInEn.join(', ')}`,
    ).toEqual({ onlyInDe: [], onlyInEn: [] });
  });
});

describe('i18n picker ⇆ resource parity', () => {
  it('every language offered in SUPPORTED_LOCALES has a registered bundle', () => {
    const offered = SUPPORTED_LOCALES.map((l) => l.code).sort();
    const registered = (Object.keys(BUNDLES) as SupportedLocale[]).sort();
    expect(registered).toEqual(offered);
  });
});

describe.each(SUPPORTED_LOCALES.map((l) => l.code))('i18n completeness — %s', (code) => {
  const bundle = BUNDLES[code];
  const categories = new Intl.PluralRules(code).resolvedOptions().pluralCategories;

  it('covers every reference static key, with no missing and no extra keys', () => {
    const localeStatic = staticKeys(bundle);
    const missing = refStaticKeys.filter((k) => !localeStatic.includes(k));
    const extra = localeStatic.filter((k) => !refStaticKeys.includes(k));
    expect(
      { missing, extra },
      `${code}.json static keys drifted. Missing: ${missing.join(', ')}. Extra: ${extra.join(', ')}`,
    ).toEqual({ missing: [], extra: [] });
  });

  it('holds a non-empty string for every key', () => {
    const empties = walk(bundle)
      .filter((e) => !e.value.trim())
      .map((e) => e.key);
    expect(empties, `${code}: empty values at ${empties.join(', ')}`).toEqual([]);
  });

  it('keeps the same interpolation variables as the reference on static keys', () => {
    const localeWalk = new Map(walk(bundle).map((e) => [e.key, e.value]));
    const mismatches: string[] = [];
    for (const key of refStaticKeys) {
      const refVal = enWalk.get(key);
      const locVal = localeWalk.get(key);
      if (typeof refVal !== 'string' || typeof locVal !== 'string') continue;
      const refVars = [...interpolationVars(refVal)].sort().join(',');
      const locVars = [...interpolationVars(locVal)].sort().join(',');
      if (refVars !== locVars) mismatches.push(`${key}: ref={${refVars}} ${code}={${locVars}}`);
    }
    expect(mismatches, mismatches.join('\n')).toEqual([]);
  });

  it('declares exactly the CLDR plural categories for the language', () => {
    const localeWalk = new Map(walk(bundle).map((e) => [e.key, e.value]));
    const localeKeys = new Set(localeWalk.keys());
    const problems: string[] = [];
    const want = [...categories].sort().join(',');
    for (const base of TRUE_PLURAL_BASES) {
      const present = PLURAL_SUFFIXES.filter((s) => localeKeys.has(`${base}_${s}`)).sort();
      const got = present.join(',');
      if (got !== want) {
        problems.push(`${base}: want categories {${want}} but found {${got}}`);
        continue;
      }
      const required = refPluralVars.get(base) ?? new Set<string>();
      for (const cat of categories) {
        const val = localeWalk.get(`${base}_${cat}`) ?? '';
        const have = interpolationVars(val);
        for (const v of have) {
          if (!required.has(v)) problems.push(`${base}_${cat}: unexpected var {{${v}}}`);
        }
        for (const v of required) {
          if (have.has(v)) continue;
          if (v === 'count' && COUNT_OPTIONAL.has(cat)) continue;
          problems.push(`${base}_${cat}: missing var {{${v}}}`);
        }
      }
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
});
