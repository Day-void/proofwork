import test from "node:test";
import assert from "node:assert/strict";
import { canAccessConversation, canStartPeerConversation, isMessageRateLimited, messagePairKey } from "../src/features/messaging/policy.mjs";

test("peer conversations require both accounts to be learners who opted in", () => {
  assert.equal(canStartPeerConversation("learner", "learner", true, true), true);
  assert.equal(canStartPeerConversation("learner", "learner", true, false), false);
  assert.equal(canStartPeerConversation("employer", "learner", true, true), false);
});

test("conversation access requires exactly two participants, membership, and no block", () => {
  assert.equal(canAccessConversation(["a", "b"], "a", false), true);
  assert.equal(canAccessConversation(["a", "b"], "outsider", false), false);
  assert.equal(canAccessConversation(["a", "b"], "a", true), false);
  assert.equal(canAccessConversation(["a", "b", "c"], "a", false), false);
});

test("conversation keys are order-independent and keep relationship context isolated", () => {
  assert.equal(messagePairKey("peer", null, "a", "b"), messagePairKey("peer", null, "b", "a"));
  assert.notEqual(messagePairKey("application", "one", "a", "b"), messagePairKey("application", "two", "a", "b"));
});

test("message volume is capped at sixty messages per minute", () => {
  assert.equal(isMessageRateLimited(59), false);
  assert.equal(isMessageRateLimited(60), true);
});
