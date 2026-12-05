import { expect, test } from "@playwright/test";

test("password visibility controls preserve values and remain independent", async ({ page }) => {
  await page.goto("/login");

  const password = page.locator("#password");
  await password.fill("ProofWork-passphrase-123!");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("ProofWork-passphrase-123!");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");

  const showPassword = page.getByRole("button", { name: "Show password" });
  await showPassword.focus();
  await page.keyboard.press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("ProofWork-passphrase-123!");
  await page.keyboard.press("Enter");
  await expect(password).toHaveAttribute("type", "password");
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/register");
  const registrationPassword = page.locator("#password");
  await registrationPassword.fill("Registration-passphrase-123!");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(registrationPassword).toHaveAttribute("type", "text");
  await expect(registrationPassword).toHaveValue("Registration-passphrase-123!");
  await expect(page).toHaveURL(/\/register$/);

  await page.goto("/reset-password?token=test-token");
  const newPassword = page.locator("#password");
  const confirmPassword = page.locator("#confirmPassword");
  await newPassword.fill("Reset-passphrase-123!");
  await confirmPassword.fill("Reset-passphrase-123!");

  await page.getByRole("button", { name: "Show new password" }).click();
  await expect(newPassword).toHaveAttribute("type", "text");
  await expect(confirmPassword).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "Show confirm new password" }).click();
  await expect(confirmPassword).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide new password" }).click();
  await expect(newPassword).toHaveAttribute("type", "password");
  await expect(confirmPassword).toHaveAttribute("type", "text");
  await expect(newPassword).toHaveValue("Reset-passphrase-123!");
  await expect(confirmPassword).toHaveValue("Reset-passphrase-123!");
  await expect(page).toHaveURL(/\/reset-password\?token=test-token$/);
});

test("desktop Explore menu stays open inside, closes outside and on Escape or navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1365, height: 768 });
  await page.goto("/");

  const menu = page.getByRole("navigation", { name: "Main navigation" }).locator("details");
  const summary = menu.locator("summary");
  await summary.click();
  await expect(menu).toHaveAttribute("open", "");

  await menu.locator("div").first().click({ position: { x: 4, y: 4 } });
  await expect(menu).toHaveAttribute("open", "");

  await summary.focus();
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open");
  await expect(summary).toBeFocused();

  await summary.click();
  await page.getByRole("group", { name: "ProofWork benefits" }).getByText("Build Skills").click();
  await expect(menu).not.toHaveAttribute("open");

  await summary.click();
  await menu.getByRole("link", { name: "For learners" }).click();
  await expect(menu).not.toHaveAttribute("open");
});

test("mobile navigation supports inside, outside, Escape and link dismissal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const menu = page.locator("details").filter({ has: page.getByLabel("Open navigation menu") });
  const summary = menu.locator("summary");
  const mobileNavigation = page.getByRole("navigation", { name: "Mobile navigation" });

  await summary.click();
  await expect(mobileNavigation).toBeVisible();
  await mobileNavigation.getByText("Explore", { exact: true }).click();
  await expect(mobileNavigation).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open");
  await expect(summary).toBeFocused();

  await summary.click();
  await page.getByRole("group", { name: "ProofWork benefits" }).getByText("Build Skills").click();
  await expect(menu).not.toHaveAttribute("open");

  await summary.click();
  await mobileNavigation.getByRole("link", { name: "For assessors" }).click();
  await expect(menu).not.toHaveAttribute("open");
});

test.describe("touch navigation", () => {
  test.use({ hasTouch: true });

  test("tapping outside closes the mobile menu", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const menu = page.locator("details").filter({ has: page.getByLabel("Open navigation menu") });
    await page.getByLabel("Open navigation menu").tap();
    await expect(menu).toHaveAttribute("open", "");

    await page.getByRole("group", { name: "ProofWork benefits" }).getByText("Build Skills").tap();
    await expect(menu).not.toHaveAttribute("open");
  });
});
