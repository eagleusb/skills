import { afterEach, beforeEach, expect, test } from "bun:test";
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = join(import.meta.dir, "../scripts/update.ts");
const original = "---\nname: gcloud\n---\nOriginal\n";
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

function update(...names: string[]) {
  return Bun.spawnSync(["bun", "scripts/update.ts", ...names], {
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
  cpSync(script, join(local, "scripts/update.ts"));
  await Bun.write(
    join(local, "skills/gke-basics/SKILL.md"),
    "---\nname: gke-basics\n---\n",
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
  const result = update("gcloud");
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
  expect(update("gcloud").stderr.toString()).toContain("local changes");
  git(local, "add", ".");
  expect(update("--verify").exitCode).toBe(0);
});

test("rejects links before applying any selected changes", () => {
  symlinkSync("../../outside", join(upstream, "skills/cloud/gke-basics/link"));
  commit(upstream);
  expect(update("gcloud", "gke-basics").stderr.toString()).toContain(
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
  expect(update("gcloud").stderr.toString()).toContain("Invalid SKILL.md");
  expect(update("../gcloud").exitCode).toBe(1);
  expect(update("unmapped").exitCode).toBe(1);
  expect(existsSync(join(local, "skills/gcloud/old.md"))).toBe(true);
});

test("refuses main", () => {
  git(local, "branch", "-m", "main");
  expect(update("gcloud").stderr.toString()).toContain("review branch");
});

test("verifies the baseline and keeps pins stable on unrelated changes", async () => {
  await Bun.write(join(upstream, "README.md"), "unrelated");
  commit(upstream);
  expect(update("--verify").exitCode).toBe(0);
  expect(update("gke-basics").exitCode).toBe(0);
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("rejects committed local drift", async () => {
  await Bun.write(join(local, "skills/gcloud/old.md"), "drift");
  commit(local);
  expect(update("gcloud").stderr.toString()).toContain("differ from pinned");
  expect(update("--verify").exitCode).toBe(1);
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("rejects rewritten upstream history", () => {
  git(upstream, "checkout", "--orphan", "replacement");
  commit(upstream);
  expect(update("gcloud").stderr.toString()).toContain(
    "does not contain pinned",
  );
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("requires a full commit and protects local manifest changes", async () => {
  const file = Bun.file(join(local, "sources.json"));
  const manifest = await file.json();
  manifest.gcloud.commit = "main";
  await Bun.write(file, JSON.stringify(manifest));
  expect(update("gcloud").stderr.toString()).toContain("local changes");
  commit(local);
  expect(update("gcloud").stderr.toString()).toContain("Invalid source");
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
  expect(update("--verify").stderr.toString()).toContain("differ from pinned");
  expect(update("gcloud").stderr.toString()).toContain("differ from pinned");
  expect(git(local, "status", "--porcelain")).toBe("");
});

test("adds a complete skill and its pin in one reviewable diff", async () => {
  const path = "skills/cloud/example";
  const markdown = "---\nname: example\ndescription: Example skill\n---\n";
  await Bun.write(join(upstream, path, "SKILL.md"), markdown);
  await Bun.write(join(upstream, path, "references/guide.md"), "Guide");
  commit(upstream);
  const pin = git(upstream, "rev-parse", "HEAD").trim();
  const result = update("--add", "google/skills", path);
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
  expect(update("--verify").exitCode).toBe(0);
});

test("rejects duplicate names, invalid paths and unmanaged local directories", async () => {
  await Bun.write(join(local, "skills/custom/notes.md"), "preserve");
  expect(
    update("--add", "google/skills", "skills/cloud/gcloud").stderr.toString(),
  ).toContain("already exists");
  expect(
    update("--add", "google/skills", "skills/custom").stderr.toString(),
  ).toContain("already exists");
  expect(
    update("--add", "google/skills", "../example").stderr.toString(),
  ).toContain("Invalid source");
  expect(
    update("--add", "owner/repo/other", "skills/example").stderr.toString(),
  ).toContain("Invalid source");
  expect(update("--add", "google/skills").exitCode).toBe(1);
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
    update("--add", "google/skills", "skills/unsafe").stderr.toString(),
  ).toContain("Unsupported upstream file");
  expect(
    update("--add", "google/skills", "skills/wrong").stderr.toString(),
  ).toContain("Invalid SKILL.md");
  expect(git(local, "status", "--porcelain")).toBe("");
});
