// ============================================================================
// Source: tests/dates-once.spec.ts
// Version: 0.2.0 — 2026-12-11
// Why: Issue #4 — a «یک‌بار» date seemed not to be added: the form cleared and no row
//      appeared, because a past one-time date was saved but never listed. These tests
//      pin the visible confirmation, the past list and the error messages.
// Env / Deps: Playwright with a frozen clock (20 Azar 1405); desktop + iPhone 13.
// ============================================================================

import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // 11 Dec 2026, 14:00 Tehran = 20 Azar 1405.
  await page.clock.install({ time: new Date("2026-12-11T10:30:00Z") });
  await page.goto("/");
  await page.getByRole("tab", { name: "تاریخ‌های من" }).click();
});

async function fill(page: import("@playwright/test").Page, title: string, day: string, month: string, year: string) {
  const tools = page.locator("#tools");
  await tools.getByRole("button", { name: "یک‌بار", exact: true }).click();
  await tools.getByLabel("عنوان").fill(title);
  await tools.getByLabel("روز", { exact: true }).fill(day);
  await tools.getByLabel("ماه", { exact: true }).selectOption(month);
  await tools.getByLabel("سال", { exact: true }).fill(year);
  await tools.getByRole("button", { name: "افزودن", exact: true }).click();
  return tools;
}

test("a future one-time date typed in Persian digits is listed and announced", async ({ page }) => {
  const tools = await fill(page, "جلسه آینده", "۲۵", "11", "۱۴۰۵");
  await expect(tools.getByRole("listitem").filter({ hasText: "جلسه آینده" })).toBeVisible();
  await expect(tools.getByRole("status")).toContainText("افزوده شد.");
  await expect(tools.getByLabel("عنوان")).toHaveValue("");
});

test("a past one-time date stays visible, marked «گذشته», and can be deleted", async ({ page }) => {
  const tools = await fill(page, "جلسه اردیبهشت", "۷", "2", "۱۴۰۵");
  const row = tools.getByRole("listitem").filter({ hasText: "جلسه اردیبهشت" });
  await expect(row).toBeVisible();
  await expect(row.getByText("گذشته", { exact: true })).toBeVisible();
  await expect(tools.getByRole("status")).toContainText("گذشته است و پایین فهرست آمده");
  expect(await page.evaluate(() => JSON.parse(window.localStorage.getItem("taghvim-dates") ?? "[]"))).toHaveLength(1);
  await row.getByRole("button", { name: "حذف جلسه اردیبهشت" }).click();
  await expect(tools.getByText("جلسه اردیبهشت")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(window.localStorage.getItem("taghvim-dates") ?? "[]"))).toHaveLength(0);
});

test("upcoming rows come before past ones", async ({ page }) => {
  await fill(page, "قدیمی", "۷", "2", "۱۴۰۵");
  const tools = await fill(page, "پیش رو", "۲۵", "11", "۱۴۰۵");
  const items = tools.getByRole("listitem");
  await expect(items.first()).toContainText("پیش رو");
  await expect(items.last()).toContainText("قدیمی");
});

test("an empty year is refused in an alert and the form keeps its contents", async ({ page }) => {
  const tools = await fill(page, "بدون سال", "۷", "2", "");
  await expect(tools.getByRole("alert")).toContainText("سال");
  await expect(tools.getByLabel("عنوان")).toHaveValue("بدون سال");
  await expect(tools.getByLabel("روز", { exact: true })).toHaveValue("۷");
  await expect(tools.getByLabel("ماه", { exact: true })).toHaveValue("2");
  expect(await page.evaluate(() => window.localStorage.getItem("taghvim-dates"))).toBeNull();
});

test("direction marks around the digits do not stop a date being added", async ({ page }) => {
  const tools = await fill(page, "با نشانه", "‏۲۵‎", "11", "‏۱۴۰۵");
  await expect(tools.getByRole("listitem").filter({ hasText: "با نشانه" })).toBeVisible();
});

test("a year field holding only invisible marks gets the once-needs-year message", async ({ page }) => {
  const tools = await fill(page, "فقط نشانه", "۷", "2", "‏‎");
  await expect(tools.getByRole("alert")).toContainText("سال");
  await expect(tools.getByRole("alert")).not.toContainText("عدد معتبر");
  expect(await page.evaluate(() => window.localStorage.getItem("taghvim-dates"))).toBeNull();
});
