import { afterEach, beforeEach, expect, test } from "bun:test";
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const command = process.env.SKILLZ_BINARY
  ? [process.env.SKILLZ_BINARY]
  : ["bun", join(import.meta.dir, "../src/skillz.ts")];
const original = "---\nname: gcloud\ndescription: Example\n---\nOriginal\n";
let root: string;
let local: string;
let upstream: string;
let env: NodeJS.ProcessEnv;

function git(cwd: string, ...args: string[]) {
  const result = Bun.spawnSync(["git", ...args], { cwd, env });

  if (result.exitCode) {
    throw new Error(result.stderr.toString());
  }

  return result.stdout.toString();
}

function commit(cwd: string) {
  git(cwd, "add", ".");
  git(
    cwd,
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.org",
    "commit",
    "-qm",
    "fixture",
  );
}

function run(...names: string[]) {
  if (names[0] === "install" || names.includes("--global")) names.push("--checkout");
  return Bun.spawnSync([...command, ...names], {
    cwd: local,
    env,
  });
}

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), "skills-test-"));
  local = join(root, "local");
  upstream = join(root, "upstream");
  env = {
    ...process.env,
    HOME: join(root, "home"),
    XDG_STATE_HOME: join(root, "state"),
    DISABLE_TELEMETRY: "1",
    SKILLZ_HTTPS: "0",
    GIT_CONFIG_GLOBAL: join(root, "gitconfig"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_ALLOW_PROTOCOL: "file",
  };
  git(
    root,
    "config",
    "--global",
    `url.file://${upstream}.insteadOf`,
    "git@github.com:google/skills.git",
  );
  git(root, "init", "-qb", "review", local);
  git(root, "init", "-qb", "main", upstream);
  await Bun.write(
    join(local, "skills/gke-basics/SKILL.md"),
    "---\nname: gke-basics\ndescription: Example\n---\n",
  );
  await Bun.write(join(local, "skills/gcloud/SKILL.md"), original);
  await Bun.write(join(local, "skills/gcloud/old.md"), "old");
  cpSync(join(local, "skills"), join(upstream, "skills/cloud"), {
    recursive: true,
  });
  commit(upstream);
  const pin = git(upstream, "rev-parse", "HEAD").trim();
  const sources = Object.fromEntries(
    ["gcloud", "gke-basics"].map((name) => [
      name,
      {
        repository: "google/skills",
        path: `skills/cloud/${name}`,
        commit: pin,
      },
    ]),
  );
  await Bun.write(
    join(local, "sources.json"),
    `${JSON.stringify(sources, null, 2)}\n`,
  );
  rmSync(join(upstream, "skills/cloud/gcloud/old.md"));
  await Bun.write(
    join(upstream, "skills/cloud/gcloud/SKILL.md"),
    `${original}Updated\n`,
  );
  commit(local);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

test("shows additions, edits and deletions in the unstaged diff", async () => {
  await Bun.write(join(upstream, "skills/cloud/gcloud/docs/new.md"), "new");
  commit(upstream);
  const result = run("update", "gcloud");
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toContain(
    git(upstream, "rev-parse", "HEAD").trim(),
  );
  expect(git(local, "diff", "--name-status")).toBe(
    "M\tskills/gcloud/SKILL.md\nA\tskills/gcloud/docs/new.md\nD\tskills/gcloud/old.md\nM\tsources.json\n",
  );
  expect(git(local, "diff", "--cached")).toBe("");
  const manifest = await Bun.file(join(local, "sources.json")).json();
  expect(manifest.gcloud.commit).toBe(
    git(upstream, "rev-parse", "HEAD").trim(),
  );
  expect(manifest["gke-basics"].commit).toBe(
    git(upstream, "rev-parse", "HEAD~").trim(),
  );
  expect(run("update", "gcloud").stderr.toString()).toContain("local changes");
  git(local, "add", ".");
  expect(run("verify").exitCode).toBe(0);
});

test("rejects links before applying any selected changes", () => {
  symlinkSync("../../outside", join(upstream, "skills/cloud/gke-basics/link"));
  commit(upstream);
  expect(run("update", "gcloud", "gke-basics").stderr.toString()).toContain(
    "Unsupported upstream file",
  );
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("rejects mismatched names and unmapped skills", async () => {
  await Bun.write(
    join(upstream, "skills/cloud/gcloud/SKILL.md"),
    "---\nname: other\n---\n",
  );
  commit(upstream);
  expect(run("update", "gcloud").stderr.toString()).toContain(
    "Invalid SKILL.md",
  );
  expect(run("update", "../gcloud").exitCode).toBe(1);
  expect(run("update", "unmapped").exitCode).toBe(1);
  expect(existsSync(join(local, "skills/gcloud/old.md"))).toBe(true);
});

test("refuses main", () => {
  git(local, "branch", "-m", "main");
  expect(run("update", "gcloud").stderr.toString()).toContain("review branch");
});

test("verifies the baseline and keeps pins stable on unrelated changes", async () => {
  await Bun.write(join(upstream, "README.md"), "unrelated");
  commit(upstream);
  expect(run("verify").exitCode).toBe(0);
  expect(run("update", "gke-basics").exitCode).toBe(0);
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("rejects committed local drift", async () => {
  await Bun.write(join(local, "skills/gcloud/old.md"), "drift");
  commit(local);
  expect(run("update", "gcloud").stderr.toString()).toContain(
    "differ from pinned",
  );
  expect(run("verify").exitCode).toBe(1);
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("rejects rewritten upstream history", () => {
  git(upstream, "checkout", "--orphan", "replacement");
  commit(upstream);
  expect(run("update", "gcloud").stderr.toString()).toContain(
    "does not contain pinned",
  );
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("requires a full commit and protects local manifest changes", async () => {
  const file = Bun.file(join(local, "sources.json"));
  const manifest = await file.json();
  manifest.gcloud.commit = "main";
  await Bun.write(file, JSON.stringify(manifest));
  expect(run("update", "gcloud").stderr.toString()).toContain("local changes");
  commit(local);
  expect(run("update", "gcloud").stderr.toString()).toContain("Invalid source");
});

test("rejects local drift even when the manifest includes a matching local tree", async () => {
  await Bun.write(join(local, "skills/gcloud/old.md"), "customized");
  commit(local);
  const file = Bun.file(join(local, "sources.json"));
  const manifest = await file.json();
  manifest.gcloud.localTree = git(
    local,
    "rev-parse",
    "HEAD:skills/gcloud",
  ).trim();
  await Bun.write(file, JSON.stringify(manifest, null, 2));
  commit(local);
  commit(upstream);
  expect(run("verify").stderr.toString()).toContain("differ from pinned");
  expect(run("update", "gcloud").stderr.toString()).toContain(
    "differ from pinned",
  );
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("adds a complete skill and its pin in one reviewable diff", async () => {
  const path = "skills/cloud/example";
  const markdown = "---\nname: example\ndescription: Example skill\n---\n";
  await Bun.write(join(upstream, path, "SKILL.md"), markdown);
  await Bun.write(join(upstream, path, "references/guide.md"), "Guide");
  commit(upstream);
  const pin = git(upstream, "rev-parse", "HEAD").trim();
  const result = run("add", "google/skills", path);
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
  expect(result.stdout.toString()).toContain(
    `https://github.com/google/skills/tree/${pin}/${path}`,
  );
  expect(git(local, "diff", "--cached")).toBe("");
  expect(git(local, "diff", "--name-status")).toBe(
    "A\tskills/example/SKILL.md\nA\tskills/example/references/guide.md\nM\tsources.json\n",
  );
  const manifest = await Bun.file(join(local, "sources.json")).json();
  expect(manifest.example).toEqual({
    repository: "google/skills",
    path,
    commit: pin,
  });
  git(local, "add", ".");
  expect(run("verify").exitCode).toBe(0);
});

test("rejects duplicate names, invalid paths and unmanaged local directories", async () => {
  await Bun.write(join(local, "skills/custom/notes.md"), "preserve");
  expect(
    run("add", "google/skills", "skills/cloud/gcloud").stderr.toString(),
  ).toContain("already exists");
  expect(
    run("add", "google/skills", "skills/custom").stderr.toString(),
  ).toContain("already exists");
  expect(run("add", "google/skills", "../example").stderr.toString()).toContain(
    "Invalid source",
  );
  expect(
    run("add", "owner/repo/other", "skills/example").stderr.toString(),
  ).toContain("Invalid source");
  expect(run("add", "google/skills").exitCode).toBe(1);
  expect(git(local, "diff")).toBe("");
});

test("refuses unsafe imports and mismatched names without writing files", async () => {
  await Bun.write(join(upstream, "skills/wrong/SKILL.md"), original);
  await Bun.write(
    join(upstream, "skills/unsafe/SKILL.md"),
    "---\nname: unsafe\n---\n",
  );
  symlinkSync("../wrong/SKILL.md", join(upstream, "skills/unsafe/link"));
  commit(upstream);
  expect(
    run("add", "google/skills", "skills/unsafe").stderr.toString(),
  ).toContain("Unsupported upstream file");
  expect(
    run("add", "google/skills", "skills/wrong").stderr.toString(),
  ).toContain("Invalid SKILL.md");
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("checks changed trees once per repository and reports updates without failing", async () => {
  commit(upstream);
  const trace = join(root, "trace");
  env.GIT_TRACE = trace;
  const result = run("check", "--json");
  expect(result.exitCode).toBe(0);
  expect(
    JSON.parse(result.stdout.toString()).map(
      (row: { update: string }) => row.update,
    ),
  ).toEqual(["Available", "Current"]);
  expect(
    (await Bun.file(trace).text()).match(/built-in: git clone/g),
  ).toHaveLength(1);
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("report is stable and preserves other rows on a missing upstream path", async () => {
  rmSync(join(upstream, "skills/cloud/gcloud"), { recursive: true });
  commit(upstream);
  const path = join(local, "README.md");
  await Bun.write(
    path,
    "Intro\n<!-- skillz:start -->\n<!-- skillz:end -->\nFooter",
  );
  expect(run("report").exitCode).toBe(1);
  const first = await Bun.file(path).text();
  expect(first).toContain("1/2 verified");
  expect(first).toContain("❌ Error");
  expect(first).toContain("✅ Verified");
  expect(first.endsWith("Footer")).toBe(true);
  expect(run("report").exitCode).toBe(1);
  expect(await Bun.file(path).text()).toBe(first);
});

test("refuses ambiguous selections and unexpected arguments", () => {
  for (const args of [
    ["update"],
    ["install"],
    ["install", "--all", "gcloud"],
    ["verify", "--json"],
    ["check", "--bad"],
    ["list", "extra"],
    ["add", "--", "-c", "skills/example"],
  ]) {
    expect(run(...args).exitCode).not.toBe(0);
  }
  expect(run("--help").stdout.toString()).toContain("skillz check");
});

test("verification refuses unstaged manifest edits and unmanaged staged skills", async () => {
  await Bun.write(join(local, "sources.json"), "{}");
  expect(run("verify").exitCode).toBe(1);
  git(local, "restore", "sources.json");
  await Bun.write(join(local, "skills/extra/SKILL.md"), original);
  git(local, "add", ".");
  expect(run("verify").exitCode).toBe(1);
});

test("copies verified skills into an isolated home and checks global files", async () => {
  const result = run("install", "--all");
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
  expect(run("verify", "--global").exitCode).toBe(0);
  await Bun.write(join(root, "home/.agents/skills/gcloud/old.md"), "changed");
  expect(run("verify", "--global").exitCode).toBe(1);
});

test("applies binary patches without changing bytes", async () => {
  const bytes = new Uint8Array([0, 255, 124, 3, 7]);
  await Bun.write(join(upstream, "skills/cloud/gcloud/file.bin"), bytes);
  commit(upstream);
  expect(run("update", "--all").exitCode).toBe(0);
  expect(await Bun.file(join(local, "skills/gcloud/file.bin")).bytes()).toEqual(
    bytes,
  );
});

test("rejects executable files and preserves the entire batch", async () => {
  git(
    upstream,
    "update-index",
    "--chmod=+x",
    "skills/cloud/gke-basics/SKILL.md",
  );
  git(
    upstream,
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.org",
    "commit",
    "-qm",
    "mode",
  );
  expect(run("update", "--all").stderr.toString()).toContain(
    "Unsupported upstream file",
  );
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("blocks installation before copying a locally modified skill", async () => {
  await Bun.write(join(local, "skills/gcloud/old.md"), "edited");
  expect(run("install", "gcloud").exitCode).toBe(1);
  expect(existsSync(join(root, "home/.agents/skills/gcloud"))).toBe(false);
});

test("rejects compiler overrides and mismatched release versions", () => {
  for (const args of [
    ["--compile-autoload-dotenv"],
    ["--define", 'SKILLZ_VERSION="v2.0.0"'],
    ["--define", 'SKILLZ_VERSION="v1.0.0"', "--aot-allow-code-from-disk"],
  ]) {
    const result = Bun.spawnSync(["bun", join(import.meta.dir, "../src/build.ts"), ...args], {
      cwd: local,
      env: { ...env, SKILLZ_VERSION: "v1.0.0" },
    });
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain("Unexpected build arguments");
  }
});

test("release build refuses committed drift before compiling", async () => {
  await Bun.write(join(local, "skills/gcloud/old.md"), "changed");
  commit(local);
  const result = Bun.spawnSync([
    "bun", join(import.meta.dir, "../src/build.ts"),
    "--define", 'SKILLZ_VERSION="v1.0.0"',
  ], {
    cwd: local,
    env: { ...env, SKILLZ_VERSION: "v1.0.0" },
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain("differ from pinned");
  expect(existsSync(join(local, "dist"))).toBe(false);
});
