// ============================================================================
// Source: src/lib/layout.test.ts
// Version: 0.2.0 — 2026-12-11
// Why: The stored home-page order: corrupt → default, unknown ids dropped, ids
//      added later inserted at their default place, moves that skip hidden blocks.
// Env / Deps: Vitest; injectable in-memory Storage methods, as view.test.ts does.
// ============================================================================

import { describe, expect, it } from 'vitest';
import {
  DESKTOP_ORDER, LAYOUT_KEY, PANELS, PANEL_NAMES, PHONE_ORDER, SHELL_ORDER, SHELL_PROFILE, SITE_PROFILE, clearLayout, edgeMessage, moveBy, moveTo,
  normalizeOrder, positionMessage, readLayout, saveLayout, type PanelId,
} from './layout';

function storage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}
const denied = () => { throw new Error('Storage unavailable'); };

describe('layout storage', () => {
  it('has a stable key and no record means the responsive default', () => {
    expect(LAYOUT_KEY).toBe('taghvim-layout');
    expect(readLayout(() => storage())).toBeNull();
  });

  it('both defaults hold every panel exactly once', () => {
    expect([...DESKTOP_ORDER].sort()).toEqual([...PANELS].sort());
    expect([...PHONE_ORDER].sort()).toEqual([...PANELS].sort());
  });

  it('round trips an order', () => {
    const store = storage();
    const order: PanelId[] = ['memorial', 'month', 'today', 'tools', 'prayer', 'month-names'];
    saveLayout(order, () => store);
    expect(readLayout(() => store)).toEqual(order);
  });

  it.each([
    ['not json', '{'],
    ['an array', '["month"]'],
    ['null', 'null'],
    ['order not an array', '{"order":"month"}'],
    ['a number in the order', '{"order":["month",3]}'],
    ['only unknown ids', '{"order":["weather"]}'],
  ])('falls back to the default on %s', (_, raw) => {
    expect(readLayout(() => storage({ [LAYOUT_KEY]: raw }))).toBeNull();
  });

  it('drops unknown ids and duplicates, keeps the rest', () => {
    const raw = JSON.stringify({ order: ['prayer', 'weather', 'month', 'prayer', 'today', 'tools', 'month-names', 'memorial'] });
    expect(readLayout(() => storage({ [LAYOUT_KEY]: raw }))).toEqual(['prayer', 'month', 'today', 'tools', 'month-names', 'memorial']);
  });

  it('does not treat a later field as corruption', () => {
    const raw = JSON.stringify({ order: [...PHONE_ORDER], hidden: ['memorial'] });
    expect(readLayout(() => storage({ [LAYOUT_KEY]: raw }))).toEqual(PHONE_ORDER);
  });

  it('inserts a panel the record has never seen after its default predecessor', () => {
    // Written before month-names existed, with the month moved to the top.
    const raw = JSON.stringify({ order: ['month', 'today', 'tools', 'memorial', 'prayer'] });
    expect(readLayout(() => storage({ [LAYOUT_KEY]: raw }))).toEqual(['month', 'today', 'tools', 'month-names', 'memorial', 'prayer']);
    // A missing first panel opens the page, as it does by default.
    expect(normalizeOrder(['month', 'tools'], ['today', 'month', 'tools'], ['today', 'month', 'tools'])).toEqual(['today', 'month', 'tools']);
  });

  it('survives storage that throws on every call', () => {
    expect(readLayout(denied)).toBeNull();
    expect(() => saveLayout([...PANELS], denied)).not.toThrow();
    expect(() => clearLayout(denied)).not.toThrow();
  });

  it('reset removes the record', () => {
    const store = storage();
    saveLayout([...PHONE_ORDER], () => store);
    clearLayout(() => store);
    expect(store.values.has(LAYOUT_KEY)).toBe(false);
  });
});

describe('moving a block', () => {
  const order: PanelId[] = [...DESKTOP_ORDER];
  it('moves one step and reports the new place among the visible ones', () => {
    expect(moveBy(order, 'month', -1)).toEqual({ order: ['month', 'today', 'tools', 'month-names', 'memorial', 'prayer'], position: 1, total: 6, moved: true });
  });

  it('does nothing at either edge', () => {
    expect(moveBy(order, 'today', -1)).toMatchObject({ order, position: 1, moved: false });
    expect(moveBy(order, 'prayer', 1)).toMatchObject({ order, position: 6, moved: false });
  });

  it('skips hidden blocks and leaves them beside the block they followed', () => {
    // month-names and prayer are off: tools → memorial is one step.
    const visible = (id: PanelId) => id !== 'month-names' && id !== 'prayer';
    const result = moveBy(order, 'memorial', -1, visible);
    expect(result).toMatchObject({ position: 3, total: 4, moved: true });
    expect(result.order).toEqual(['today', 'month', 'memorial', 'month-names', 'tools', 'prayer']);
  });

  it('drags to any visible index, clamped', () => {
    expect(moveTo(order, 'prayer', 0).order[0]).toBe('prayer');
    expect(moveTo(order, 'today', 99).order.at(-1)).toBe('today');
  });

  it('says the place in Persian digits', () => {
    expect(positionMessage('تقویم ماه', 2, 6)).toBe('تقویم ماه، جای ۲ از ۶');
    expect(edgeMessage('تقویم ماه', -1)).toContain('بالاترین');
  });
});

describe('rows that are switched off keep their slot', () => {
  const order: PanelId[] = [...DESKTOP_ORDER];
  // memorial off, prayer off (religious off), month-names off (avestan off): the default site.
  const visible = (id: PanelId) => id === 'today' || id === 'month' || id === 'tools';

  it('moving tools up past nothing hidden never drags a hidden row along', () => {
    const result = moveBy(order, 'tools', -1, visible);
    expect(result.order).toEqual(['today', 'tools', 'month', 'month-names', 'memorial', 'prayer']);
    expect(result).toMatchObject({ position: 2, total: 3 });
  });

  it('a hidden row reappears where it was when its switch comes back on', () => {
    const moved = moveBy(order, 'tools', -1, visible).order;
    // memorial switched on: it is still after month-names, which is still after month.
    const all = (id: PanelId) => id !== 'month-names' && id !== 'prayer';
    expect(moved.filter(all)).toEqual(['today', 'tools', 'month', 'memorial']);
  });

  it('the visible count is what the announcement says', () => {
    expect(positionMessage(PANEL_NAMES.tools, 2, 3)).toBe('ابزارهای تاریخ، جای ۲ از ۳');
  });
});

describe('profiles', () => {
  it('the site profile is the page as it is', () => {
    expect(SITE_PROFILE.desktop).toEqual(['today', 'month', 'tools', 'month-names', 'memorial', 'prayer']);
    expect(SITE_PROFILE.phone[0]).toBe('month');
  });

  it('the shell moves only today and month and opens on the month below lg', () => {
    expect([...SHELL_PROFILE.known].sort()).toEqual(['month', 'today']);
    expect(SHELL_PROFILE.phone).toEqual(['month', 'today']);
    expect(SHELL_PROFILE.desktop).toEqual(['today', 'month']);
    expect(SHELL_PROFILE.names.today).toContain('مناسبت');
    expect(SHELL_ORDER).toEqual(['today', 'month']);
  });

  it('a shell record is read against the shell rows only', () => {
    const store = storage({ [LAYOUT_KEY]: JSON.stringify({ order: ['tools', 'month', 'today'] }) });
    expect(readLayout(() => store, SHELL_PROFILE.known, SHELL_PROFILE.desktop)).toEqual(['month', 'today']);
    const missing = storage({ [LAYOUT_KEY]: JSON.stringify({ order: ['month'] }) });
    expect(readLayout(() => missing, SHELL_PROFILE.known, SHELL_PROFILE.desktop)).toEqual(['today', 'month']);
  });
});
