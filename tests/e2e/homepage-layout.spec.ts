import { expect, test } from "@playwright/test";

test("desktop homepage presents the brand, proof points, and working learner image together", async ({ page }) => {
  await page.setViewportSize({ width: 1365, height: 768 });
  await page.goto("/");

  const heading = page.getByRole("heading", { level: 1, name: /Skills deserve more than claims/ });
  const heroImage = page.getByRole("img", { name: /Learner working on a software project/ });
  await expect(heading).toBeVisible();
  await expect(heroImage).toBeVisible();
  await expect(page.getByRole("group", { name: "What ProofWork helps you do" })).toContainText(/Trusted\s*verification/);
  await expect(page.getByRole("group", { name: "Built for learners and employers" })).toContainText("For learners");
  await expect(page.getByRole("group", { name: "Built for learners and employers" })).toContainText("For employers");

  const headingBox = await heading.boundingBox();
  const imageBox = await heroImage.boundingBox();
  expect(headingBox).not.toBeNull();
  expect(imageBox).not.toBeNull();
  expect(headingBox!.x + headingBox!.width).toBeLessThanOrEqual(imageBox!.x + 1);

  await page.getByRole("navigation", { name: "Main navigation" }).getByText("Explore", { exact: true }).click();
  const exploreMenu = page.getByRole("navigation", { name: "Main navigation" }).locator("details");
  await expect(exploreMenu.getByRole("link", { name: "For learners" })).toBeVisible();
  await expect(exploreMenu.getByRole("link", { name: "For employers" })).toBeVisible();
  await expect(exploreMenu.getByRole("link", { name: "For assessors" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Start your journey/ })).toHaveAttribute("href", "/register");
});

for (const viewport of [
  { width: 900, height: 1000, name: "tablet" },
  { width: 390, height: 844, name: "mobile" },
]) {
  test(`${viewport.name} homepage keeps all hero content within the viewport`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: /Skills deserve more than claims/ })).toBeVisible();
    await expect(page.getByRole("img", { name: /Learner working on a software project/ })).toBeVisible();
    const widths = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(widths.document).toBeLessThanOrEqual(widths.viewport);

    if (viewport.width <= 650) {
      await page.getByLabel("Open navigation menu").click();
      await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
      await expect(page.getByRole("link", { name: "For assessors" })).toBeVisible();
    }
  });
}
