import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { Pool } from "@neondatabase/serverless";
import { expect, test, type BrowserContext } from "@playwright/test";

loadEnvConfig(process.cwd());
const enabled = process.env.PLAYWRIGHT_TEST_MUTATIONS === "1";
const baseUrl = process.env.PLAYWRIGHT_BASE_URL;
const databaseUrl = (process.env.TEST_DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL_UNPOOLED)?.trim().replace(/^(['"])(.*)\1$/, "$2");

test("peer messages require opt-in, stay private, notify, report, and respect blocks", async ({ browser }) => {
  test.skip(!enabled, "Set PLAYWRIGHT_TEST_MUTATIONS=1 to use the disposable test branch.");
  test.setTimeout(240_000);
  const origin = baseUrl ? new URL(baseUrl) : undefined;
  if (!origin || !new Set(["localhost", "127.0.0.1", "::1"]).has(origin.hostname)) throw new Error("Messaging E2E is restricted to a local app origin; no accounts were created.");
  if (!databaseUrl || !new URL(databaseUrl).hostname.startsWith("ep-cool-fog-beasjboh.")) throw new Error("Messaging E2E requires the proofwork-feature-test branch; no accounts were created.");

  const suffix = randomUUID();
  const emails = ["a", "b", "outsider"].map((name) => `proofwork-message-${name}-${suffix}@example.invalid`);
  const names = ["Synthetic Messaging Learner A", "Synthetic Messaging Learner B", "Synthetic Messaging Outsider"];
  const password = `Test-${randomUUID()}-Aa1!`;
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  const contexts: BrowserContext[] = [];
  try {
    const accounts = [] as Array<{ page: import("@playwright/test").Page; id: string }>;
    for (let index = 0; index < emails.length; index++) {
      const context = await browser.newContext();
      contexts.push(context);
      const page = await context.newPage();
      await page.goto("/register");
      await page.getByLabel("Email address").fill(emails[index]);
      await page.getByLabel("Your name").fill(names[index]);
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Create my account" }).click();
      await expect(page).toHaveURL(/\/dashboard\/?$/, { timeout: 30_000 });
      const [account] = (await pool.query(`SELECT id FROM "user" WHERE email=$1`, [emails[index]])).rows;
      expect(account?.id).toBeTruthy();
      accounts.push({ page, id: account.id as string });
      await pool.query(`INSERT INTO learner_profile (id,user_id,allow_peer_messages) VALUES ($1,$2,false) ON CONFLICT (user_id) DO UPDATE SET allow_peer_messages=false`, [randomUUID(), account.id]);
    }
    const [first, second, outsider] = accounts;
    await first.page.goto("/messages");
    await expect(first.page.getByRole("heading", { name: "Learners open to peer messages" })).toHaveCount(0);
    await pool.query(`UPDATE learner_profile SET allow_peer_messages=true WHERE user_id=ANY($1::text[])`, [[first.id, second.id]]);

    await first.page.goto("/messages");
    await expect(first.page.getByRole("heading", { name: "Learners open to peer messages" })).toBeVisible();
    await first.page.getByRole("button", { name: `Message ${names[1]}` }).click();
    await expect(first.page).toHaveURL(/\/messages\/[0-9a-f-]+$/, { timeout: 30_000 });
    await expect(first.page.getByRole("heading", { name: names[1] })).toBeVisible();
    const conversationId = new URL(first.page.url()).pathname.split("/").at(-1)!;
    await first.page.getByLabel("Write a message").fill("Hello, I would like to share project feedback.");
    await first.page.getByRole("button", { name: "Send message" }).click();
    await expect(first.page.getByText("Hello, I would like to share project feedback.")).toBeVisible({ timeout: 30_000 });
    const [storedMessage] = (await pool.query(`SELECT body FROM direct_message WHERE conversation_id=$1 AND sender_id=$2 ORDER BY created_at DESC LIMIT 1`, [conversationId, first.id])).rows;
    expect(storedMessage?.body).toBe("Hello, I would like to share project feedback.");

    await second.page.goto("/messages");
    await expect(second.page.getByText("Hello, I would like to share project feedback.")).toBeVisible({ timeout: 30_000 });
    await expect(second.page.getByText("Unread", { exact: true })).toBeVisible();
    const [notification] = (await pool.query(`SELECT category, href FROM notification WHERE user_id=$1 AND category='message' ORDER BY created_at DESC LIMIT 1`, [second.id])).rows;
    expect(notification).toEqual({ category: "message", href: `/messages/${conversationId}` });
    await second.page.getByText("Hello, I would like to share project feedback.").click();
    await expect(second.page.getByRole("heading", { name: names[0] })).toBeVisible();
    await second.page.getByText("Report this message").click();
    await second.page.getByLabel("Why are you reporting it?").fill("Synthetic moderation report to verify participant scoped reporting.");
    await second.page.getByRole("button", { name: "Send report" }).click();
    await expect.poll(async () => (await pool.query(`SELECT status FROM message_report WHERE reporter_id=$1`, [second.id])).rows[0]?.status).toBe("open");
    await second.page.getByRole("button", { name: "Block participant" }).click();
    await expect(second.page.getByText("This conversation is paused because a participant blocked the other.")).toBeVisible({ timeout: 30_000 });

    const outsiderResponse = await outsider.page.goto(`/messages/${conversationId}`);
    expect([200, 404]).toContain(outsiderResponse?.status());
    await expect(outsider.page.getByRole("heading", { name: "That page has moved or does not exist" })).toBeVisible({ timeout: 30_000 });
    await expect(outsider.page.getByText("Hello, I would like to share project feedback.")).toHaveCount(0);
    await first.page.goto(`/messages/${conversationId}`);
    await expect(first.page.getByText("The other participant paused messages.")).toBeVisible({ timeout: 30_000 });
    expect(await first.page.getByRole("button", { name: "Send message" }).count()).toBe(0);
    expect((await pool.query(`SELECT count(*)::int AS count FROM direct_message WHERE conversation_id=$1`, [conversationId])).rows[0]?.count).toBe(1);

    // Seed a synthetic employer-task relationship to cover learner-employer authorization.
    await pool.query(`UPDATE "user" SET role='employer' WHERE id=$1`, [outsider.id]);
    const taskId = randomUUID();
    await pool.query(`INSERT INTO employer_task (id, employer_id, learner_id, title, skill_area, instructions, criteria)
      VALUES ($1,$2,$3,'Synthetic message task','Communication','Discuss a project update','Clear and respectful response')`, [taskId, outsider.id, first.id]);
    await outsider.page.goto("/messages");
    await expect(outsider.page.getByRole("heading", { name: "Employer tasks" })).toBeVisible();
    await outsider.page.getByRole("button", { name: `Message ${names[0]}` }).click();
    await expect(outsider.page).toHaveURL(/\/messages\/[0-9a-f-]+$/, { timeout: 30_000 });
    await expect(outsider.page.getByRole("heading", { name: names[0] })).toBeVisible({ timeout: 30_000 });
    await outsider.page.getByLabel("Write a message").fill("Following up on the task details.");
    await outsider.page.getByRole("button", { name: "Send message" }).click();
    await expect(outsider.page.getByText("Following up on the task details.")).toBeVisible({ timeout: 30_000 });
    const taskConversationId = new URL(outsider.page.url()).pathname.split("/").at(-1)!;
    expect((await pool.query(`SELECT count(*)::int AS count FROM direct_message WHERE conversation_id=$1 AND body=$2`, [taskConversationId, "Following up on the task details."])).rows[0]?.count).toBe(1);
    await first.page.goto("/messages");
    await expect(first.page.getByText("Following up on the task details.")).toBeVisible({ timeout: 30_000 });
  } finally {
    await Promise.allSettled(contexts.map((context) => context.close()));
    try {
      const syntheticUsers = (await pool.query(`SELECT id FROM "user" WHERE email=ANY($1::text[])`, [emails])).rows.map((row) => row.id);
      if (syntheticUsers.length) await pool.query(`DELETE FROM conversation WHERE id IN (
        SELECT conversation_id FROM conversation_participant WHERE user_id=ANY($1::text[])
      )`, [syntheticUsers]);
      await pool.query(`DELETE FROM "user" WHERE email=ANY($1::text[])`, [emails]);
      const leftovers = (await pool.query(`SELECT count(*)::int AS count FROM "user" WHERE email=ANY($1::text[])`, [emails])).rows[0]?.count;
      if (leftovers !== 0) throw new Error("Synthetic messaging accounts remain after cleanup.");
    } finally {
      await pool.end();
    }
  }
});
