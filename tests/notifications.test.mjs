import test from "node:test";
import assert from "node:assert/strict";
import { notificationValues } from "../src/features/notifications/service.ts";

test("notification records accept internal links and bounded content", () => {
  const value = notificationValues({ userId: "user-1", category: "application", title: "Application update", body: "Your application moved forward.", href: "/dashboard/opportunities", dedupeKey: "application:1:interview" });
  assert.equal(value.userId, "user-1");
  assert.match(value.id, /^[0-9a-f-]{36}$/i);
});

test("notification links cannot redirect users off-site", () => {
  for (const href of ["https://example.com", "//example.com", "javascript:alert(1)"]) {
    assert.throws(() => notificationValues({ userId: "user-1", category: "account", title: "Update", body: "Details", href, dedupeKey: "account:1" }));
  }
});

test("notification content is length-bounded", () => {
  assert.throws(() => notificationValues({ userId: "user-1", category: "account", title: "", body: "Details", href: "/dashboard", dedupeKey: "account:1" }));
  assert.throws(() => notificationValues({ userId: "user-1", category: "account", title: "Update", body: "x".repeat(501), href: "/dashboard", dedupeKey: "account:1" }));
});
