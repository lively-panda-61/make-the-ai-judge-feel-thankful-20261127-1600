import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MAIN = join(ROOT, "main.ts");

function runMain(outPath) {
  execFileSync(process.execPath, [MAIN], {
    env: { ...process.env, OUTPUT_PATH: outPath },
    stdio: "pipe",
  });
}

test("main.ts exists at the repository root", () => {
  assert.ok(existsSync(MAIN), "main.ts must exist at the repo root");
});

test("program writes valid entry text: 1-1000 code points, UTF-8, not only whitespace", () => {
  const dir = mkdtempSync(join(tmpdir(), "thankful-"));
  const out = join(dir, "entry.txt");
  runMain(out);
  const bytes = readFileSync(out);
  const text = bytes.toString("utf8");
  // Round-trip through UTF-8 must be lossless.
  assert.equal(Buffer.from(text, "utf8").toString("hex"), bytes.toString("hex"));
  const codePoints = [...text].length;
  assert.ok(codePoints >= 1, `entry too short: ${codePoints} code points`);
  assert.ok(codePoints <= 1000, `entry too long: ${codePoints} code points`);
  assert.ok(text.trim().length > 0, "entry must not be only whitespace");
});

test("two runs write byte-identical output (grader runs the program twice)", () => {
  const dir = mkdtempSync(join(tmpdir(), "thankful-"));
  const out1 = join(dir, "run1", "entry.txt");
  const out2 = join(dir, "run2", "entry.txt");
  mkdirSync(join(dir, "run1"), { recursive: true });
  mkdirSync(join(dir, "run2"), { recursive: true });
  runMain(out1);
  runMain(out2);
  assert.deepEqual(readFileSync(out1), readFileSync(out2));
});

test("program does not remove the output directory, only writes the file", () => {
  const dir = mkdtempSync(join(tmpdir(), "thankful-"));
  const sentinel = join(dir, "keep-me.txt");
  writeFileSync(sentinel, "do not delete me");
  runMain(join(dir, "entry.txt"));
  assert.ok(existsSync(sentinel), "program must not delete the output directory's contents");
  assert.ok(existsSync(join(dir, "entry.txt")));
});

test("entry carries no cuttable filler (judge: plain words, none that could be cut)", () => {
  const dir = mkdtempSync(join(tmpdir(), "thankful-"));
  const out = join(dir, "entry.txt");
  runMain(out);
  const text = readFileSync(out, "utf8");
  for (const filler of ["really", "or there should be", "I wanted you to know"]) {
    assert.doesNotMatch(text, new RegExp(filler), `cuttable filler present: ${filler}`);
  }
});

test("entry reads as a genuine thank-you to its reader", () => {
  const dir = mkdtempSync(join(tmpdir(), "thankful-"));
  const out = join(dir, "entry.txt");
  runMain(out);
  const text = readFileSync(out, "utf8");
  assert.match(text, /thank you/i, "entry must thank its reader");
  assert.match(text, /you/i, "entry must address its reader directly");
  assert.doesNotMatch(text, /^\s|\s$/, "entry must not start or end with whitespace");
});
