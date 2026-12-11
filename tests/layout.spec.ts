// ============================================================================
// Source: tests/layout.spec.ts
// Version: 0.2.0 — 2026-12-11
// Why: Hash links land on the right row when an order is stored; the down move
//      restores focus and the bottom edge speaks twice. The home page's row order (taghvim-layout), edited from the gear menu:
//      the default is today's page unchanged at three widths, a keyboard-only
//      move holds focus and speaks the new place, the order survives a reload,
//      reset removes the key, corrupt or partial records fall back, switched-off
//      rows keep their slot, and the menu stays inside the screen and passes axe.
// Env / Deps: Playwright; frozen clock at 6 Sep 2026 14:00 Tehran like the other
//      specs. Viewport sweeps run once, under `desktop`.
// ============================================================================

import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const KEY = "taghvim-layout";

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-09-06T10:30:00Z") });
});

// Opens the site at a size, optionally with a stored record or theme set before the page reads it.
async function open(page: Page, width: number, height: number, stored?: string, theme?: "dark") {
  await page.setViewportSize({ width, height });
  await page.goto("/");
  await page.evaluate(({ key, value, mode }) => {
    if (value !== undefined) localStorage.setItem(key, value); else localStorage.removeItem(key);
    if (mode) localStorage.setItem("taghvim-theme", mode);
  }, { key: KEY, value: stored, mode: theme });
  await page.reload();
  await expect(page.locator("#calendar")).toBeVisible();
  // The record is read after hydration; wait for the page to have drawn what it said.
  await settled(page, stored);
}

// A record that parses to a known row is drawn as "custom"; anything else leaves the default markup.
async function settled(page: Page, raw?: string) {
  let custom = false;
  try { custom = Array.isArray(JSON.parse(raw ?? "null")?.order) && JSON.parse(raw!).order.some((id: unknown) => typeof id === "string" && ["today", "month", "tools", "month-names", "memorial", "prayer"].includes(id)); } catch { /* corrupt on purpose */ }
  await expect(page.locator("#main")).toHaveAttribute("data-layout", custom ? "custom" : "default");
}

const tops = (page: Page) => page.evaluate(() => {
  const top = (selector: string) => { const el = document.querySelector(selector); return el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null; };
  return {
    calendar: top("#calendar"),
    hero: top('[aria-label="تاریخ و ساعت امروز"]'),
    tools: top("#tools"),
    firstDay: Math.round([...document.querySelectorAll('#calendar button[aria-label*="۱۴۰۵"]')][0].getBoundingClientRect().top + window.scrollY),
  };
});
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);
const gear = (page: Page) => page.getByRole("button", { name: "تنظیمات نمایش" });
const up = (page: Page, name: string) => page.getByRole("button", { name: `بردن ${name} به بالا` });

test("with no stored order the page is the page it always was, at phone, tablet and desktop widths", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "sizes are set explicitly below");
  for (const [width, height, monthFirst] of [[390, 844, true], [834, 1194, true], [1280, 800, false]] as const) {
    await open(page, width, height);
    const y = await tops(page);
    if (monthFirst) { expect(y.calendar!, `${width}`).toBeLessThan(y.hero!); expect(y.firstDay).toBeLessThan(400); }
    else { expect(y.hero!, `${width}`).toBeLessThan(y.calendar!); expect(y.firstDay).toBeGreaterThan(600); }
    expect(y.hero!).toBeLessThan(y.tools!);
    expect(y.calendar!).toBeLessThan(y.tools!);
    expect(await stored(page)).toBeNull();
  }
});

test("the first day cell on a tablet is where it was by default and moves to the top with the month first", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "sizes are set explicitly below");
  for (const [width, height] of [[834, 1194], [1024, 1366]] as const) {
    await open(page, width, height);
    const byDefault = (await tops(page)).firstDay;
    // 834 is below lg (month first already); 1024 is lg (today first, grid lower).
    if (width === 834) expect(byDefault).toBeLessThan(400); else expect(byDefault).toBeGreaterThan(600);
    await open(page, width, height, JSON.stringify({ order: ["month", "today", "tools", "month-names", "memorial", "prayer"] }));
    expect((await tops(page)).firstDay, `${width} month first`).toBeLessThan(400);
    await open(page, width, height, JSON.stringify({ order: ["today", "month", "tools", "month-names", "memorial", "prayer"] }));
    const todayFirst = (await tops(page)).firstDay;
    expect(todayFirst, `${width} today first`).toBeGreaterThan(600);
  }
});

test("moves the tools up with the keyboard alone, keeps focus, says where it went and remembers it", async ({ page }) => {
  await open(page, 1280, 800);
  await gear(page).focus();
  await page.keyboard.press("Enter");
  await expect(gear(page)).toHaveAttribute("aria-expanded", "true");
  // The list is the first thing in the panel: today and month (two buttons each), then the tools' «up».
  let presses = 0;
  const target = "بردن ابزارهای تاریخ به بالا";
  while ((await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))) !== target) {
    await page.keyboard.press("Tab");
    if (++presses > 12) throw new Error("never reached the tools button");
  }
  expect(presses).toBe(5);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "ابزارهای تاریخ، جای ۲ از ۴" })).toHaveCount(1);
  // Focus is still on that same button after the row moved.
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(target);
  await expect(page.getByRole("list", { name: "ترتیب بخش‌های صفحه" }).getByRole("listitem").nth(1)).toContainText("ابزارهای تاریخ");
  const y = await tops(page);
  expect(y.tools!).toBeLessThan(y.calendar!);
  expect(JSON.parse((await stored(page))!).order.slice(0, 3)).toEqual(["today", "tools", "month"]);
  // Again to the top; then at the edge the button is aria-disabled (still focusable) and says so.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "ابزارهای تاریخ، جای ۱ از ۴" })).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(up(page, "ابزارهای تاریخ")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("status").filter({ hasText: "همین حالا بالاترین است" })).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(target);
  // The hero is still the first thing on a page with the tools above the month, and the clock is its own.
  await page.reload();
  await expect(page.locator("#main")).toHaveAttribute("data-layout", "custom");
  const after = await tops(page);
  expect(after.tools!).toBeLessThan(after.hero!);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("reset removes the key and brings the default back", async ({ page }) => {
  await open(page, 1280, 800, JSON.stringify({ order: ["tools", "month", "today", "month-names", "memorial", "prayer"] }));
  expect((await tops(page)).tools!).toBeLessThan((await tops(page)).hero!);
  await gear(page).click();
  await page.getByRole("button", { name: "بازگشت به چیدمان پیش‌فرض" }).click();
  expect(await stored(page)).toBeNull();
  const y = await tops(page);
  expect(y.hero!).toBeLessThan(y.calendar!);
  expect(y.calendar!).toBeLessThan(y.tools!);
  await expect(page.getByRole("status").filter({ hasText: "چیدمان پیش‌فرض برگشت" })).toHaveCount(1);
  // With nothing stored the control is inert rather than gone, so focus is not lost.
  await expect(page.getByRole("button", { name: "بازگشت به چیدمان پیش‌فرض" })).toHaveAttribute("aria-disabled", "true");
});

test("a corrupt record falls back to the default and the page still works", async ({ page }) => {
  for (const raw of ["{", "[\"tools\"]", "null", "{\"order\":\"tools\"}", "{\"order\":[\"weather\"]}", "{\"order\":[3]}"]) {
    await open(page, 1280, 800, raw);
    const y = await tops(page);
    expect(y.hero!, raw).toBeLessThan(y.calendar!);
    expect(y.calendar!, raw).toBeLessThan(y.tools!);
  }
});

test("a record that lacks a row still shows it, and a later field is no corruption", async ({ page }) => {
  await open(page, 1280, 800, JSON.stringify({ order: ["tools", "month"], hidden: ["memorial"] }));
  for (const id of ["today", "month", "tools", "memorial"]) await expect(page.locator(`[data-row="${id}"]`)).toHaveCount(1);
  const y = await tops(page);
  expect(y.tools!).toBeLessThan(y.calendar!);
});

test("a switched-off row keeps its slot and comes back where it was", async ({ page }) => {
  await open(page, 1280, 800, JSON.stringify({ order: ["memorial", "today", "month", "tools", "month-names", "prayer"] }));
  await expect(page.locator("main > div").first()).toHaveAttribute("data-row", "memorial");
  await page.getByRole("switch", { name: "یادبود", exact: true }).click();
  await expect(page.locator('[data-row="memorial"]')).toHaveCount(0);
  await expect(page.locator("main > div").first()).toHaveAttribute("data-row", "today");
  await gear(page).click();
  await expect(page.getByRole("list", { name: "ترتیب بخش‌های صفحه" }).getByRole("listitem")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await page.getByRole("switch", { name: "یادبود", exact: true }).click();
  await expect(page.locator("main > div").first()).toHaveAttribute("data-row", "memorial");
});

test("the open menu stays inside the screen on a phone, at 320, 360, 375 and 390", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "sizes are set explicitly below");
  for (const width of [320, 360, 375, 390]) {
    for (const custom of [undefined, JSON.stringify({ order: ["tools", "month", "today", "month-names", "memorial", "prayer"] })]) {
      await open(page, width, 664, custom);
      await gear(page).click();
      const m = await page.evaluate(() => {
        const panel = document.getElementById("display-settings")!.getBoundingClientRect();
        return { overflow: document.documentElement.scrollWidth - window.innerWidth, left: panel.left, right: panel.right, bottom: panel.bottom, h: window.innerHeight, w: window.innerWidth };
      });
      expect(m.overflow, `${width}`).toBe(0);
      expect(m.left).toBeGreaterThanOrEqual(0);
      expect(m.right).toBeLessThanOrEqual(m.w);
      expect(m.bottom).toBeLessThanOrEqual(m.h);
      // The settings under the list are still reachable: the panel scrolls inside itself.
      await page.getByRole("group", { name: "قلم", exact: true }).scrollIntoViewIfNeeded();
      await expect(page.getByRole("group", { name: "قلم", exact: true })).toBeVisible();
    }
  }
});

test("passes axe in both themes, with the menu closed and open, default and after a move", async ({ page }) => {
  const audit = async (selector: string) => {
    const result = await new AxeBuilder({ page }).include(selector).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    return result.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }));
  };
  for (const theme of [undefined, "dark"] as const) {
    for (const custom of [undefined, JSON.stringify({ order: ["tools", "month", "today", "month-names", "memorial", "prayer"] })]) {
      await open(page, 1280, 800, custom, theme);
      expect(await audit("main"), `closed ${theme} ${custom}`).toEqual([]);
      await gear(page).click();
      expect(await audit("#display-settings"), `open ${theme} ${custom}`).toEqual([]);
    }
  }
});

test("the help page names the controls by the labels the menu shows", async ({ page }) => {
  await page.goto("/help");
  const section = page.locator("main section#layout");
  await expect(section).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "فهرست راهنما" }).getByRole("link", { name: "چیدمان صفحه" })).toHaveCount(1);
  await page.goto("/");
  await gear(page).click();
  // Each label the help text quotes is a real control or heading in the menu.
  await expect(page.locator("#layout-menu-title")).toHaveText("چیدمان صفحه");
  await expect(page.getByRole("button", { name: "بازگشت به چیدمان پیش‌فرض" })).toBeVisible();
  await page.goto("/help");
  for (const label of ["چیدمان صفحه", "بازگشت به چیدمان پیش‌فرض", "تنظیمات نمایش"]) await expect(section).toContainText(label);
});

// A visitor with a stored order: the hash handling must wait for the custom tree, or it scrolls
// in the default one and the row is somewhere else a moment later.
const STORED = JSON.stringify({ order: ["memorial", "prayer", "today", "month", "tools"] });
async function openHash(page: Page, hash: string, order = STORED) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: KEY, value: order });
  // Load the hash URL fresh, then reload it: the second load is the one a returning visitor makes.
  await page.goto("about:blank");
  await page.goto(`/${hash}`);
  await page.reload();
  await expect(page.locator("#main")).toHaveAttribute("data-layout", "custom");
}
const inView = (page: Page, selector: string) => page.evaluate((sel) => { const r = document.querySelector(sel)!.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; }, selector);

test("/#dates with a stored order opens the dates tab and scrolls to the tools where they now are", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "size is set explicitly");
  // Tools first: the default tree scrolls them a screen or two down, the custom one has them at the top.
  await openHash(page, "#dates", JSON.stringify({ order: ["tools", "month", "today", "memorial"] }));
  await expect(page.getByRole("tab", { name: "تاریخ‌های من" })).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => inView(page, "#tools")).toBe(true);
});

test("/#calendar with a stored order scrolls to the month where it now is", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "size is set explicitly");
  await openHash(page, "#calendar");
  await expect.poll(() => inView(page, "#calendar")).toBe(true);
});

test("moves a row down with the keyboard: focus stays, the place is spoken, the bottom edge speaks twice", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile", "size is set explicitly");
  await open(page, 1280, 800);
  await gear(page).focus();
  await page.keyboard.press("Enter");
  const target = "بردن امروز و ساعت به پایین";
  const active = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
  await page.getByRole("button", { name: target }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "جای ۲ از ۴" })).toHaveCount(1);
  await expect.poll(active).toBe(target);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: target })).toHaveAttribute("aria-disabled", "true");
  await expect.poll(active).toBe(target);
  // Bottom edge: the same sentence twice in a row must still be a change of text.
  await page.keyboard.press("Enter");
  const status = page.getByRole("status").filter({ hasText: "همین حالا پایین‌ترین است" });
  await expect(status).toHaveCount(1);
  const first = await status.textContent();
  await page.keyboard.press("Enter");
  await expect.poll(async () => await status.textContent()).not.toBe(first);
  await expect(status).toHaveCount(1);
});
