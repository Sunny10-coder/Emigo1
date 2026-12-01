import assert from "node:assert/strict";
import test from "node:test";
import { slugUsername, validUsername } from "./names.ts";

test("usernames keep letters, numbers, and underscores", () => {
  assert.equal(slugUsername("Ada Lovelace!"), "adalovelace");
  assert.equal(validUsername("ada"), true);
  assert.equal(validUsername("ab"), false);
  assert.equal(validUsername("Ada"), false);
});
