import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const command = process.env.SKILLZ_BINARY
  ? [process.env.SKILLZ_BINARY, "--checkout"]
  : ["bun", join(import.meta.dir, "../src/skillz.ts")];
const markdown = "---\nname: example\ndescription: Example skill\n---\n";
let root: string;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), "skills-verify-"));
  await Bun.write(join(root, "skills/example/SKILL.md"), markdown);
  await Bun.write(join(root, "home/.agents/skills/example/SKILL.md"), markdown);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

async function verify(
  skills: Record<string, unknown>,
  state = join(root, "state"),
) {
  const home = join(root, "home");
  const directory = state ? join(state, "skills") : join(home, ".agents");
  await Bun.write(
    join(directory, ".skill-lock.json"),
    JSON.stringify({ version: 3, skills }),
  );
  return Bun.spawnSync([...command, "verify", "--global"], {
    cwd: root,
    env: { ...process.env, HOME: home, XDG_STATE_HOME: state },
  }).exitCode;
}

test("accepts the shared checkout in both global lockfile locations", async () => {
  const example = { sourceType: "local", source: root };
  expect(await verify({ example })).toBe(0);
  expect(await verify({ example }, "")).toBe(0);
});

test("rejects missing, extra and foreign skills", async () => {
  const example = { sourceType: "local", source: root };
  expect(await verify({})).toBe(1);
  expect(await verify({ example, extra: example })).toBe(1);
  expect(await verify({ example, malformed: {} })).toBe(1);
  expect(await verify({ example: { ...example, source: "/other" } })).toBe(1);
  expect(await verify({ example: { ...example, sourceType: "github" } })).toBe(
    1,
  );
});

test("rejects a locked skill missing from disk", async () => {
  rmSync(join(root, "home/.agents/skills/example/SKILL.md"));
  expect(await verify({ example: { sourceType: "local", source: root } })).toBe(
    1,
  );
});

test("rejects untracked installations outside the checkout inventory", async () => {
  await Bun.write(
    join(root, "home/.agents/skills/extra/SKILL.md"),
    markdown.replace("example", "extra"),
  );
  expect(await verify({ example: { sourceType: "local", source: root } })).toBe(
    1,
  );
});

test("checks supporting files and respects source copy exclusions", async () => {
  const lock = { example: { sourceType: "local", source: root } };
  await Bun.write(join(root, "skills/example/metadata.json"), "{}");
  expect(await verify(lock)).toBe(0);
  await Bun.write(join(root, "skills/example/helper.txt"), "helper");
  expect(await verify(lock)).toBe(1);
});
