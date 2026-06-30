import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEnvFile, parseEnvFile } from "../dist/index.js";

test("parseEnvFile handles comments, blanks, exports, and quoted values", () => {
  const parsed = parseEnvFile(`
# ignored
NEXT_PUBLIC_API_URL=https://example.com
export STRIPE_SECRET_KEY="sk_test_123"
TWILIO_AUTH_TOKEN='abc def'
EMPTY=
INLINE=value # local note
`);

  assert.deepEqual(parsed.keys, [
    "NEXT_PUBLIC_API_URL",
    "STRIPE_SECRET_KEY",
    "TWILIO_AUTH_TOKEN",
    "EMPTY",
    "INLINE",
  ]);
  assert.equal(parsed.values.NEXT_PUBLIC_API_URL, "https://example.com");
  assert.equal(parsed.values.STRIPE_SECRET_KEY, "sk_test_123");
  assert.equal(parsed.values.TWILIO_AUTH_TOKEN, "abc def");
  assert.equal(parsed.values.EMPTY, "");
  assert.equal(parsed.values.INLINE, "value");
});

test("formatEnvFile emits pull-safe .env content", () => {
  assert.equal(
    formatEnvFile({
      SIMPLE: "value",
      WITH_SPACE: "hello world",
      MULTILINE: "a\nb",
    }),
    'SIMPLE=value\nWITH_SPACE="hello world"\nMULTILINE="a\\nb"\n',
  );
});
