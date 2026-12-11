// ============================================================================
// Source: src/lib/privacy-settings.ts
// Version: 0.2.0 — 2026-12-11
// Why: The settings /about#privacy says are kept in the browser, one phrase per
//      localStorage key, so the page renders from this list and a test can fail
//      when a key is written without being named to the visitor.
// Env / Deps: None. Keys must match the constants in view.ts, preferences.ts etc.
// ============================================================================

// Order is the order of the sentence. `taghvim-view` carries two things (event groups
// and month names) in one phrase. Excluded on purpose, see the test: legacy
// `taghvim-scope` (only read to migrate) and content `taghvim-dates` (own paragraph).
export const PRIVACY_SETTINGS: { key: string; phrase: string }[] = [
  { key: 'taghvim-city', phrase: 'شهر اوقات شرعی' },
  { key: 'taghvim-theme', phrase: 'پوسته' },
  { key: 'taghvim-accent', phrase: 'رنگ' },
  { key: 'taghvim-motif', phrase: 'نقش کارت امروز' },
  { key: 'taghvim-font', phrase: 'قلم' },
  { key: 'taghvim-size', phrase: 'اندازهٔ قلم' },
  { key: 'taghvim-clocks', phrase: 'ساعت شهرهای انتخابی' },
  { key: 'taghvim-card', phrase: 'پس‌زمینهٔ تصویر روز' },
  { key: 'taghvim-layout', phrase: 'ترتیب بخش‌های صفحه' },
  { key: 'taghvim-view', phrase: 'و اینکه کدام دسته از مناسبت‌ها و کدام نام ماه‌ها را می‌بینی' },
];

// The sentence's list, joined the way the page prints it.
export const PRIVACY_SETTINGS_TEXT = PRIVACY_SETTINGS.map((setting) => setting.phrase).join('، ');
