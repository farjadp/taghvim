// ============================================================================
// Source: tests/about-privacy.spec.ts
// Version: 0.1.1 — 2026-12-11
// Why: /about#privacy is a public claim the store listings link to. Pins the
//      extension heading (Chrome and Firefox share a bundle) and the apps
//      section: no internet, no memorial, no backup, widgets read no dates.
// Env / Deps: Playwright; E2E_PORT configurable.
// ============================================================================

import { expect, test } from "@playwright/test";

test("the privacy section covers both browsers and the apps", async ({ page }) => {
  await page.goto("/about");
  const privacy = page.locator("#privacy");
  await expect(privacy.getByRole("heading", { level: 3, name: "افزونهٔ کروم و فایرفاکس" })).toBeVisible();
  await expect(privacy.getByRole("heading", { level: 3, name: "برنامهٔ اندروید و آیفون/آیپد" })).toBeVisible();
  await expect(privacy).toContainText("برنامه اجازهٔ دسترسی به اینترنت ندارد");
  await expect(privacy).toContainText("یادبود جاویدنامان در آن‌ها نیست");
  await expect(privacy).toContainText("پشتیبان‌گیری ابری و انتقال به گوشی تازه کنار گذاشته شده است");
  await expect(privacy).toContainText("فایل «تاریخ‌های من» و کارت روز فقط وقتی از گوشی بیرون می‌روند");
  await expect(privacy).toContainText("«تاریخ‌های من» محتواست نه تنظیم");
  await expect(privacy).toContainText("ویجت‌ها فقط تنظیمات نمایش را می‌خوانند، نه تاریخ‌های تو را");
  await expect(privacy).toContainText("آخرین به‌روزرسانی: ۲۰ آذر ۱۴۰۵");
  // The memorial stays the one exception on the site; the page must still say so.
  await expect(privacy).toContainText("هیچ درخواستی به بیرون از این سایت نمی‌رود");
});
