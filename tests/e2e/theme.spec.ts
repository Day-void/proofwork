import { expect, test } from "@playwright/test";

test("appearance preference persists and follows system changes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  const root = page.locator("html");
  const appearance = page.locator('select[aria-label="Color appearance"]:visible').first();

  await expect(root).toHaveAttribute("data-appearance", "system");
  await expect(root).toHaveAttribute("data-theme", "dark");

  await appearance.selectOption("light");
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(root).toHaveAttribute("data-appearance", "light");
  await expect(root).toHaveAttribute("data-theme", "light");

  await appearance.selectOption("dark");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.goto("/login");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.goto("/");
  await appearance.selectOption("system");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-theme", "light");
});

test("dark appearance does not cause horizontal overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => window.localStorage.setItem("proofwork-appearance", "dark"));
  await page.goto("/");

  const widths = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
});
