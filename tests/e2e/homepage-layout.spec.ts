import { expect, test } from "@playwright/test";

test("desktop homepage centers the hero between symmetrical feature columns", async ({ page }) => {
  await page.setViewportSize({ width: 1365, height: 768 });
  await page.goto("/");

  const columns = page.getByRole("group", { name: "ProofWork benefits" }).getByRole("list");
  await expect(columns).toHaveCount(2);
  await expect(columns.nth(0).getByRole("listitem")).toHaveText([
    /Build SkillsLearn through projects\./,
    /Get VerifiedProve your abilities\./,
  ]);
  await expect(columns.nth(1).getByRole("listitem")).toHaveText([
    /Unlock OpportunitiesConnect with employers\./,
    /Grow TogetherJoin a supportive community\./,
  ]);

  const cardBoxes = await Promise.all(
    [0, 1].flatMap((column) =>
      [0, 1].map((row) => columns.nth(column).getByRole("listitem").nth(row).boundingBox()),
    ),
  );
  const boxes = cardBoxes.filter((box): box is NonNullable<typeof box> => box !== null);
  expect(boxes).toHaveLength(4);
  expect(Math.max(...boxes.map(({ width }) => width)) - Math.min(...boxes.map(({ width }) => width))).toBeLessThan(1);
  expect(Math.max(...boxes.map(({ height }) => height)) - Math.min(...boxes.map(({ height }) => height))).toBeLessThan(1);
  expect(Math.abs(boxes[0].y - boxes[2].y)).toBeLessThan(1);
  expect(Math.abs(boxes[1].y - boxes[3].y)).toBeLessThan(1);

  const copy = await page.locator("h1").evaluate((element) => {
    const box = element.closest("div")?.getBoundingClientRect();
    return box && { x: box.x, y: box.y, width: box.width, height: box.height };
  });
  expect(copy).not.toBeNull();
  for (const card of boxes) {
    const overlaps = card.x < copy!.x + copy!.width
      && card.x + card.width > copy!.x
      && card.y < copy!.y + copy!.height
      && card.y + card.height > copy!.y;
    expect(overlaps).toBe(false);
  }

  await page.getByRole("navigation", { name: "Main navigation" }).getByText("Explore", { exact: true }).click();
  const exploreMenu = page.getByRole("navigation", { name: "Main navigation" }).locator("details");
  await expect(exploreMenu.getByRole("link", { name: "For learners" })).toBeVisible();
  await expect(exploreMenu.getByRole("link", { name: "For employers" })).toBeVisible();
  await expect(exploreMenu.getByRole("link", { name: "For assessors" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Get started/ })).toHaveAttribute("href", "/register");
});

for (const viewport of [
  { width: 900, height: 1000, name: "tablet" },
  { width: 390, height: 844, name: "mobile" },
]) {
  test(`${viewport.name} homepage keeps all hero content within the viewport`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/");

    await expect(page.getByRole("group", { name: "ProofWork benefits" }).getByRole("listitem")).toHaveCount(4);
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
