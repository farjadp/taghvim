// ============================================================================
// Source: src/lib/layout.ts
// Version: 0.2.0 — 2026-12-11
// Why: The visitor's own order of the home page's rows. Null means «the default», which is not one
//      order but the responsive one the page already has: the month first on a
//      phone, today first from lg. Only a visitor who moves something gets an
//      explicit order, and then it holds at every width.
// Env / Deps: Browser localStorage (taghvim-layout), guarded like lib/view. Each
//      origin keeps its own: the site, both extensions and the apps never share it.
// ============================================================================

import { fa } from './calendar';

export const LAYOUT_KEY = 'taghvim-layout';

// A ROW is the unit that moves, not a card (Farjad, 11 Dec). At lg the hero and the second
// calendars share a row, as do the month and its occasions; moving them as one keeps both
// rows intact at every width instead of leaving a hole beside a lone half. There is no
// hiding in v1, and «نرخ ارز» stays a tab inside `tools`, not a row of its own.
export const PANELS = ['today', 'month', 'tools', 'month-names', 'memorial', 'prayer'] as const;
export type PanelId = (typeof PANELS)[number];

export const PANEL_NAMES: Record<PanelId, string> = {
  today: 'امروز و ساعت',
  month: 'تقویم ماه',
  tools: 'ابزارهای تاریخ',
  'month-names': 'نام ماه‌ها',
  memorial: 'یادبود جاویدنامان',
  prayer: 'اوقات شرعی',
};

/**
 * The extension and app shell (extension/src/new-tab.tsx) move only these two: at lg the
 * new tab is one pinned screen of two columns, and the tools box lives below it by design.
 * Swapping the pair is the move that matters there — the grid sat at 1244px on an iPad.
 */
export const SHELL_ORDER: readonly PanelId[] = ['today', 'month'];

/** The page as it is today from lg up. */
export const DESKTOP_ORDER: readonly PanelId[] = PANELS;
/** The page as it is today below lg: the month opens it (calendar-app's order-first). */
export const PHONE_ORDER: readonly PanelId[] = ['month', 'today', 'tools', 'month-names', 'memorial', 'prayer'];

/**
 * What differs between the site and the shell: which rows exist, what the default is at
 * each width, and what a row is called. In the shell «امروز» also carries the day's
 * occasions list, which sits under the hero in the same column.
 */
export type LayoutProfile = {
  known: readonly PanelId[];
  desktop: readonly PanelId[];
  phone: readonly PanelId[];
  names: Record<PanelId, string>;
};
export const SITE_PROFILE: LayoutProfile = { known: PANELS, desktop: DESKTOP_ORDER, phone: PHONE_ORDER, names: PANEL_NAMES };
// The shell's default is the month first below lg (the site's phone rule, extended to the
// iPad in portrait, which is below lg too) and today first from lg up.
export const SHELL_PROFILE: LayoutProfile = {
  known: SHELL_ORDER,
  desktop: SHELL_ORDER,
  phone: ['month', 'today'],
  names: { ...PANEL_NAMES, today: 'امروز و مناسبت‌ها' },
};

type StorageGetter = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * A stored list made whole against the ids this build knows. Unknown ids are dropped
 * (a panel removed, or a newer build's panel on an older one); duplicates keep their
 * first place; an id this record has never seen is inserted right after the id that
 * precedes it in `fallback`, so a panel added in a later release appears where it would
 * by default instead of at the bottom. Anything that is not an array of strings is
 * corrupt: null, and the caller falls back to the default.
 */
export function normalizeOrder<T extends string>(stored: unknown, known: readonly T[], fallback: readonly T[]): T[] | null {
  if (!Array.isArray(stored) || !stored.every((id) => typeof id === 'string')) return null;
  const knownSet = new Set<string>(known);
  const order: T[] = [];
  for (const id of stored as string[]) if (knownSet.has(id) && !order.includes(id as T)) order.push(id as T);
  if (order.length === 0) return null;
  fallback.forEach((id, index) => {
    if (order.includes(id)) return;
    // Nearest default predecessor already placed; none means it opens the page.
    const before = fallback.slice(0, index).reverse().find((prev) => order.includes(prev));
    order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, id);
  });
  return order;
}

/** The stored order, or null for the default. A record is `{ order: string[] }`. */
export function readLayout(getStorage?: StorageGetter, known: readonly PanelId[] = PANELS, fallback: readonly PanelId[] = DESKTOP_ORDER): PanelId[] | null {
  try {
    const storage = getStorage ? getStorage() : window.localStorage;
    const raw = storage.getItem(LAYOUT_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    // No key count and no "only `order`" rule: a later `hidden` field must not make
    // every record written before it corrupt (AGENTS.md, ViewPreferences).
    return normalizeOrder((parsed as { order?: unknown }).order, known, fallback);
  } catch {
    return null;
  }
}

export function saveLayout(order: readonly PanelId[], getStorage?: StorageGetter): void {
  try {
    const storage = getStorage ? getStorage() : window.localStorage;
    storage.setItem(LAYOUT_KEY, JSON.stringify({ order }));
  } catch {
    // The in-memory order still applies until the page closes.
  }
}

/** «بازگشت به چیدمان پیش‌فرض»: forget the record, so the responsive default returns. */
export function clearLayout(getStorage?: StorageGetter): void {
  try {
    const storage = getStorage ? getStorage() : window.localStorage;
    storage.removeItem(LAYOUT_KEY);
  } catch {
    // Nothing stored, or nothing reachable; the caller resets its state either way.
  }
}

export type Move<T> = { order: T[]; position: number; total: number; moved: boolean };

/**
 * Move `id` to `target`, an index among the VISIBLE ids only. Hidden ids (the memorial
 * with its switch off, prayer with religious off) keep their absolute slot, so moving
 * something past where they would be never drags them along.
 */
export function moveTo<T extends string>(order: readonly T[], id: T, target: number, visible: (id: T) => boolean = () => true): Move<T> {
  const shown = order.filter(visible);
  const from = shown.indexOf(id);
  const to = Math.max(0, Math.min(shown.length - 1, target));
  if (from === -1) return { order: [...order], position: 0, total: shown.length, moved: false };
  if (from === to) return { order: [...order], position: from + 1, total: shown.length, moved: false };
  const nextShown = shown.filter((x) => x !== id);
  nextShown.splice(to, 0, id);
  // Hidden ids keep their absolute slots; the visible ones fill the others in the new order.
  let next = 0;
  const result = order.map((x) => (visible(x) ? nextShown[next++] : x));
  return { order: result, position: to + 1, total: shown.length, moved: true };
}

/** One step up (-1) or down (+1) among the visible blocks. */
export function moveBy<T extends string>(order: readonly T[], id: T, delta: -1 | 1, visible: (id: T) => boolean = () => true): Move<T> {
  return moveTo(order, id, order.filter(visible).indexOf(id) + delta, visible);
}

/** What a screen reader hears after a move: «تقویم ماه، جای ۲ از ۶». */
export function positionMessage(name: string, position: number, total: number): string {
  return `${name}، جای ${fa(position)} از ${fa(total)}`;
}

/** What it hears when there is nowhere further to go, rather than silence. */
export function edgeMessage(name: string, delta: -1 | 1): string {
  return delta < 0 ? `${name} همین حالا بالاترین است` : `${name} همین حالا پایین‌ترین است`;
}
