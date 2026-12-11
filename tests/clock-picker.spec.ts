// ============================================================================
// Source: tests/clock-picker.spec.ts
// Version: 0.1.0 — 2026-12-11
// Why: Below lg the second calendars card, later in the DOM, painted over the last
//      row of the city picker, so those cities could not be clicked. A real click
//      (no force) on the last city must land and take effect at phone and tablet widths.
// Env / Deps: Playwright; E2E_PORT configurable; a Toronto device so the add control shows.
// ============================================================================

import { expect, test } from "@playwright/test";

test.use({ timezoneId: "America/Toronto" });

for (const size of [{ width: 390, height: 844 }, { width: 834, height: 1194 }]) {
  test(`the last city in the second-clock picker is clickable at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    const clocks = page.getByTestId("world-clocks");
    await clocks.getByRole("button", { name: "افزودن شهر" }).click();
    const last = clocks.locator("div.absolute button").last();
    const city = (await last.textContent())?.trim() ?? "";
    expect(city).not.toBe("");
    await last.scrollIntoViewIfNeeded();
    // A real click: Playwright refuses it when another element receives the pointer
    await last.click({ timeout: 3000 });
    await expect(clocks).toContainText(city);
    await expect(clocks.getByRole("button", { name: `حذف ${city}` })).toBeVisible();
  });
}
