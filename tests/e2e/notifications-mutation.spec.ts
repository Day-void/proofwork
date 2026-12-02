import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

loadEnvConfig(process.cwd());

const mutationsEnabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const testDatabaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("notifications are private to each learner and can be marked read", async ({ browser }) => {
  test.skip(!mutationsEnabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to enable this disposable-branch journey.");
  test.setTimeout(180_000);

  const origin = baseUrl ? new URL(baseUrl) : undefined;
  if (!origin || !new Set(["localhost", "127.0.0.1", "::1"]).has(origin.hostname)) {
    throw new Error("Notification mutation E2E is restricted to a local app origin; no accounts were created.");
  }
  if (!testDatabaseUrl || !new URL(testDatabaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) {
    throw new Error("Notification mutation E2E requires the proofwork-feature-test Neon branch; no accounts were created.");
  }

  const suffix = randomUUID();
  const emails = [`proofwork-notification-a-${suffix}@example.invalid`, `proofwork-notification-b-${suffix}@example.invalid`];
  const title = `Synthetic inbox update ${suffix.slice(0, 8)}`;
  const password = `Test-${randomUUID()}-Aa1!`;
  const pool = new Pool({ connectionString: testDatabaseUrl, max: 1 });
  const contexts: BrowserContext[] = [];

  async function register(email: string, name: string) {
    const context = await browser.newContext();
    contexts.push(context);
    const page = await context.newPage();
    await page.goto("/register");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create my account" }).click();
    await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
    const [account] = (await pool.query(`SELECT id FROM "user" WHERE email=$1`, [email])).rows;
    expect(account?.id).toBeTruthy();
    return { context, page, userId: account.id as string };
  }

  try {
    const first = await register(emails[0], "Synthetic Notification Learner A");
    const notificationId = randomUUID();
    await pool.query(`INSERT INTO notification (id,user_id,category,title,body,href,dedupe_key)
      VALUES ($1,$2,'application',$3,'A synthetic status update for inbox verification.','/dashboard/opportunities',$4)`,
    [notificationId, first.userId, title, `e2e:${suffix}:application`]);

    await first.page.goto("/dashboard/notifications");
    await expect(first.page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    const item = first.page.locator("article").filter({ hasText: title });
    await expect(item).toBeVisible();
    await expect(item.getByRole("link", { name: "View update" })).toHaveAttribute("href", "/dashboard/opportunities");
    await item.getByRole("button", { name: "Mark read" }).click();
    await first.page.reload();
    await expect(item.getByRole("button", { name: "Mark read" })).toHaveCount(0);
    await expect.poll(async () => {
      const [state] = (await pool.query(`SELECT read_at FROM notification WHERE id=$1 AND user_id=$2`, [notificationId, first.userId])).rows;
      return Boolean(state?.read_at);
    }, { timeout: 10_000 }).toBe(true);

    await first.page.goto("/dashboard/notifications/preferences");
    await expect(first.page.getByRole("heading", { name: "Notification preferences" })).toBeVisible();
    await first.page.getByRole("button", { name: "Turn off Applications notifications" }).click();
    await expect.poll(async () => {
      const [preference] = (await pool.query(`SELECT enabled FROM notification_preference WHERE user_id=$1 AND category='application'`, [first.userId])).rows;
      return preference?.enabled;
    }, { timeout: 10_000 }).toBe(false);
    await first.page.reload();
    await expect(first.page.getByRole("button", { name: "Turn on Applications notifications" })).toBeVisible();

    const second = await register(emails[1], "Synthetic Notification Learner B");
    await second.page.goto("/dashboard/notifications");
    await expect(second.page.getByText("You’re all caught up")).toBeVisible();
    await expect(second.page.getByText(title)).toHaveCount(0);
  } finally {
    for (const context of contexts) await context.close();
    try {
      await pool.query(`DELETE FROM "user" WHERE email = ANY($1::text[])`, [emails]);
      const leftovers = await pool.query(`SELECT count(*)::int AS count FROM "user" WHERE email = ANY($1::text[])`, [emails]);
      if (leftovers.rows[0]?.count !== 0) throw new Error("Synthetic notification accounts remain after cleanup.");
    } finally {
      await pool.end();
    }
  }
});
