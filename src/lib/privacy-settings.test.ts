// ============================================================================
// Source: src/lib/privacy-settings.test.ts
// Version: 0.1.0 — 2026-12-11
// Why: Drift guard for «چه چیزی ذخیره می‌شود»: every taghvim-* localStorage key
//      written in src/ must be named in the privacy sentence, or the claim is false.
// Env / Deps: Reads src/ from disk; the about page source.
// ============================================================================

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRIVACY_SETTINGS, PRIVACY_SETTINGS_TEXT } from './privacy-settings';

const EXCLUDED = new Set(['taghvim-scope', 'taghvim-dates']);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

// A key is a string literal that is exactly `taghvim-<letters>`: file names such as
// "taghvim-dates.ics" and templates such as `taghvim-${year}` do not match.
function keysInSource(): string[] {
  const found = new Set<string>();
  for (const file of sourceFiles(join(process.cwd(), 'src'))) {
    for (const match of readFileSync(file, 'utf8').matchAll(/['"`](taghvim-[a-z]+)['"`]/g)) found.add(match[1]);
  }
  return [...found].sort();
}

describe('privacy sentence names every stored setting', () => {
  const keys = keysInSource();

  it('finds the keys it is meant to guard', () => {
    expect(keys).toEqual(expect.arrayContaining([
      'taghvim-city', 'taghvim-theme', 'taghvim-accent', 'taghvim-motif', 'taghvim-font',
      'taghvim-size', 'taghvim-clocks', 'taghvim-card', 'taghvim-view', 'taghvim-scope', 'taghvim-dates',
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

  it('is what the about page prints, and the old count is gone', () => {
    const page = readFileSync(join(process.cwd(), 'src/app/about/page.tsx'), 'utf8');
    expect(page).toContain('PRIVACY_SETTINGS_TEXT');
    expect(page).not.toContain('شش تنظیم');
    expect(PRIVACY_SETTINGS_TEXT).toContain('نام ماه‌ها');
  });
});
