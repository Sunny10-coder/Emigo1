import assert from "node:assert/strict";
import test from "node:test";
import {
  canSeeSharedMoment,
  togetherImageVisible,
  widgetMomentAllowed,
  widgetShouldClear,
} from "./privacy.ts";

const base = {
  viewerId: "b",
  authorId: "a",
  recipientIds: ["b"],
  deleted: false,
  areFriends: true,
  blocked: false,
};

test("friends who were sent a photo can see it", () => {
  assert.equal(canSeeSharedMoment(base), true);
});

test("strangers, ex-friends, blocks, and deletions cannot", () => {
  assert.equal(canSeeSharedMoment({ ...base, areFriends: false }), false);
  assert.equal(canSeeSharedMoment({ ...base, recipientIds: [] }), false);
  assert.equal(canSeeSharedMoment({ ...base, blocked: true }), false);
  assert.equal(canSeeSharedMoment({ ...base, deleted: true }), false);
  assert.equal(canSeeSharedMoment({ ...base, viewerId: "c" }), false);
});

test("authors can still see their own moment", () => {
  assert.equal(canSeeSharedMoment({ ...base, viewerId: "a", areFriends: false }), true);
});

test("widgets only show an allowed friend's photo", () => {
  const widget = {
    ...base,
    favorite: false,
    mode: "any" as const,
    selectedFriendId: null,
  };
  assert.equal(widgetMomentAllowed(widget), true);
  assert.equal(widgetMomentAllowed({ ...widget, viewerId: "a", authorId: "a" }), false);
  assert.equal(
    widgetMomentAllowed({ ...widget, mode: "friend", selectedFriendId: "z" }),
    false,
  );
  assert.equal(
    widgetMomentAllowed({ ...widget, mode: "friend", selectedFriendId: "a" }),
    true,
  );
  assert.equal(widgetMomentAllowed({ ...widget, mode: "favorites" }), false);
  assert.equal(widgetMomentAllowed({ ...widget, mode: "favorites", favorite: true }), true);
  assert.equal(widgetMomentAllowed({ ...widget, areFriends: false }), false);
});

test("together photos stay private until both sides submit", () => {
  assert.equal(
    togetherImageVisible({ viewerId: "b", ownerId: "a", status: "pending" }),
    false,
  );
  assert.equal(
    togetherImageVisible({ viewerId: "a", ownerId: "a", status: "pending" }),
    true,
  );
  assert.equal(
    togetherImageVisible({ viewerId: "b", ownerId: "a", status: "complete" }),
    true,
  );
});

test("widgets clear when signed out or no longer allowed", () => {
  assert.equal(widgetShouldClear({ signedOut: true, allowed: true }), true);
  assert.equal(widgetShouldClear({ signedOut: false, allowed: false }), true);
  assert.equal(widgetShouldClear({ signedOut: false, allowed: true }), false);
});
