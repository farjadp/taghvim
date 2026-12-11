// ============================================================================
// Source: src/lib/privacy-settings.test.ts
// Version: 0.2.1 — 2026-12-11
// Why: Drift guard for «چه چیزی ذخیره می‌شود»: every taghvim-* localStorage key
//      written in src/ must be named in the privacy sentence, or the claim is false.
// Env / Deps: Reads src/ from disk; the about page source.
// ============================================================================

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRIVACY_SETTINGS, PRIVACY_SETTINGS_TEXT } from './privacy-settings';

const EXCLUDED = new Set(['taghvim-scope', 'taghvim-dates']);

const SELF = join('src', 'lib', 'privacy-settings.ts');
// Dynamic key building the scan cannot see. Only the day card's file-name template is allowed.
const DYNAMIC_ALLOWED = new Set([join('src', 'lib', 'day-card.ts')]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !/\.d\.ts$/.test(name) ? [path] : [];
  });
}

function scannedFiles(): string[] {
  return ['src', 'extension/src']
    .flatMap((dir) => sourceFiles(join(process.cwd(), dir)))
    .filter((file) => !file.endsWith(SELF));
}

// Comments name keys in prose; only code counts. Strings here never contain `//`
// followed by a key, so a simple strip is enough.
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

// A key is a quoted string literal that is exactly `taghvim-<name>`: file names such as
// "taghvim-dates.ics" do not match. Backticks are excluded so comments and templates never count.
function keysInSource(): string[] {
  const found = new Set<string>();
  for (const file of scannedFiles()) {
    for (const match of stripComments(readFileSync(file, 'utf8')).matchAll(/['"](taghvim-[a-z][a-z0-9-]*)['"]/g)) found.add(match[1]);
  }
  return [...found].sort();
}

function dynamicKeyBuilders(): string[] {
  return scannedFiles()
    .filter((file) => !DYNAMIC_ALLOWED.has(file.slice(process.cwd().length + 1)))
    .filter((file) => /['"]taghvim-['"]\s*\+|`taghvim-\$\{/.test(stripComments(readFileSync(file, 'utf8'))));
}

describe('privacy sentence names every stored setting', () => {
  const keys = keysInSource();

  it('finds the keys it is meant to guard', () => {
    expect(keys).toEqual(expect.arrayContaining([
      'taghvim-city', 'taghvim-theme', 'taghvim-accent', 'taghvim-motif', 'taghvim-font',
      'taghvim-size', 'taghvim-clocks', 'taghvim-card', 'taghvim-layout', 'taghvim-view', 'taghvim-scope', 'taghvim-dates',
    ]));
  });

  it('has a phrase for each key written in src/, and none for a key that is not', () => {
    const named = new Set(PRIVACY_SETTINGS.map((setting) => setting.key));
    const missing = keys.filter((key) => !EXCLUDED.has(key) && !named.has(key));
    expect(missing, `add a phrase to PRIVACY_SETTINGS for: ${missing.join(', ')}`).toEqual([]);
    const stale = [...named].filter((key) => !keys.includes(key));
    expect(stale).toEqual([]);
    for (const key of EXCLUDED) expect(named.has(key)).toBe(false);
  });

  it('builds no key dynamically outside the day card file name', () => {
    expect(dynamicKeyBuilders()).toEqual([]);
  });

  it('is what the about page prints, and the old count is gone', () => {
    const page = readFileSync(join(process.cwd(), 'src/app/about/page.tsx'), 'utf8');
    expect(page).toContain('PRIVACY_SETTINGS_TEXT');
    expect(page).not.toContain('شش تنظیم');
    expect(PRIVACY_SETTINGS_TEXT).toContain('نام ماه‌ها');
    expect(`چند تنظیم، فقط در حافظهٔ مرورگر خودت و فقط روی همین دستگاه: ${PRIVACY_SETTINGS_TEXT}.`).toBe(
      'چند تنظیم، فقط در حافظهٔ مرورگر خودت و فقط روی همین دستگاه: شهر اوقات شرعی، پوسته، رنگ، نقش کارت امروز، قلم، اندازهٔ قلم، ساعت شهرهای انتخابی، پس‌زمینهٔ تصویر روز، ترتیب بخش‌های صفحه، و اینکه کدام دسته از مناسبت‌ها و کدام نام ماه‌ها را می‌بینی.',
    );
  });
});
