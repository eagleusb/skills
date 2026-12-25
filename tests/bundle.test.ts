import { expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { embedded, validatePath } from "../src/lib/skills/bundle";

test("rejects unsafe paths and corrupted bundles", async () => {
  for (const path of ["/file", "../file", "dir/../file", "dir\\file", "C:/file"])
    expect(() => validatePath(path)).toThrow();
  await expect(
    embedded({ data: "{}", digest: "bad" }, "list", []),
  ).rejects.toThrow("integrity");
});

const binary = process.env.SKILLZ_BINARY;
test.skipIf(!binary)("binary installs and verifies only embedded files offline", async () => {
  const home = mkdtempSync(join(tmpdir(), "skillz-home-"));
  function run(...args: string[]) {
    return Bun.spawnSync([binary!, ...args], {
      cwd: home,
      env: { HOME: home, XDG_STATE_HOME: join(home, "state"), PATH: "/missing" },
    });
  }
  try {
    const names = Object.keys(await Bun.file(join(import.meta.dir, "../sources.json")).json()).sort();
    await Bun.write(join(home, "skills/gcloud/SKILL.md"), "untrusted");
    await Bun.write(join(home, "sources.json"), "{}");
    expect(run("list").stdout.toString().trim().split("\n")).toEqual(names);
    expect(run("install", "gcloud", "../other").exitCode).toBe(1);
    expect(run("install", "gcloud").exitCode).toBe(0);
    const dir = join(home, ".agents/skills");
    expect(readdirSync(dir)).toEqual(["gcloud"]);
    expect(run("install", "--all").exitCode).toBe(0);
    expect(run("verify", "--global").exitCode).toBe(0);
    for (const path of new Bun.Glob("**/*").scanSync({
      cwd: join(import.meta.dir, "../skills"), dot: true, onlyFiles: true,
    })) {
      const expected = await Bun.file(join(import.meta.dir, "../skills", path)).bytes();
      expect(await Bun.file(join(dir, path)).bytes()).toEqual(expected);
    }
    await Bun.write(join(dir, "gcloud/SKILL.md"), "changed");
    expect(run("verify", "--global").exitCode).toBe(1);
    const lock = await Bun.file(join(home, "state/skills/.skill-lock.json")).json();
    const source = lock.skills.gcloud.source;
    expect(source.startsWith(join(home, ".skillz-"))).toBe(true);
    symlinkSync(home, source);
    expect(run("install", "gcloud").exitCode).toBe(1);
    expect(await Bun.file(join(home, "skills/gcloud/SKILL.md")).text()).toBe("untrusted");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}, 20000);
