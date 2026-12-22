import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sources from "../sources.json";

import type { Clone, GitOptions, SkillName } from "./types";

function git(args: string[], options: GitOptions = {}) {
  const result = Bun.spawnSync(["git", ...args], {
    stdin: "ignore",
    ...options,
  });

  if (result.exitCode !== 0) {
    throw new Error(result.stderr.toString().trim() || "Git command failed");
  }

  return result.stdout;
}

function validate(tree: string, name: SkillName, cwd: string) {
  const files = git(["ls-tree", "-rz", tree], { cwd }).toString().split("\0");

  for (const file of files) {
    if (!file) {
      continue;
    }

    const path = file.slice(file.indexOf("\t") + 1);

    if (
      !file.startsWith("100644 blob ") ||
      /[\p{Cc}\\]/u.test(path) ||
      path.split("/").some((part) => part.toLowerCase().startsWith(".git")) ||
      (path.includes("/") && path.toLowerCase().endsWith("/skill.md"))
    ) {
      throw new Error(
        `Unsupported upstream file in ${name}: ${JSON.stringify(path)}`,
      );
    }
  }

  const markdown = git(["show", `${tree}/SKILL.md`], { cwd }).toString();
  const [prefix, header, body] = markdown.split(/^---\s*$/m, 3);
  const metadata: unknown = header && Bun.YAML.parse(header);

  if (
    prefix !== "" ||
    body === undefined ||
    typeof metadata !== "object" ||
    metadata === null ||
    !("name" in metadata) ||
    metadata.name !== name
  ) {
    throw new Error(`Invalid SKILL.md for ${name}`);
  }
}

function skillPath(name: SkillName) {
  return `skills/${name}`;
}

function manifestPatch(temp: string) {
  // Give both paths one prefix component so git apply handles the entire batch together.
  mkdirSync(join(temp, "old"));
  mkdirSync(join(temp, "new"));
  writeFileSync(
    join(temp, "old/sources.json"),
    git(["show", "HEAD:sources.json"]),
  );
  writeFileSync(
    join(temp, "new/sources.json"),
    `${JSON.stringify(sources, null, 2)}\n`,
  );
  const diff = Bun.spawnSync(
    [
      "git",
      "diff",
      "--no-index",
      "--no-prefix",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      "old/sources.json",
      "new/sources.json",
    ],
    { cwd: temp },
  );

  if (diff.exitCode !== 1 || !diff.stdout.length) {
    throw new Error(
      diff.stderr.toString() || "Failed to prepare sources.json patch",
    );
  }

  return diff.stdout;
}

function collect(names: SkillName[], temp: string, verify: boolean) {
  const baseline = verify ? git(["write-tree"]).toString().trim() : "HEAD";
  const clones = new Map<string, Clone>();
  const patches = [];

  for (const name of names) {
    const source = sources[name];
    const { repository, path, commit: pinned } = source;
    const segments = [...repository.split("/"), ...path.split("/")];

    if (
      repository.split("/").length !== 2 ||
      !segments.every((part) => /^[\w-][\w.-]*$/.test(part)) ||
      typeof pinned !== "string" ||
      !/^[0-9a-f]{40}$/.test(pinned)
    ) {
      throw new Error(`Invalid source for ${name}`);
    }

    let clone = clones.get(repository);

    if (!clone) {
      const dir = join(temp, String(clones.size));
      git([
        "clone",
        "--bare",
        "--single-branch",
        "--filter=blob:none",
        "--no-tags",
        `git@github.com:${repository}.git`,
        dir,
      ]);
      const commit = git(["-C", dir, "rev-parse", "HEAD"]).toString().trim();
      clone = { dir, commit };
      clones.set(repository, clone);
    }

    const { dir: cwd, commit } = clone;
    const local = skillPath(name);
    const previous = `${pinned}:${path}`;
    const tree = `${commit}:${path}`;
    const ancestry = Bun.spawnSync(
      ["git", "merge-base", "--is-ancestor", pinned, commit],
      { cwd },
    );

    if (ancestry.exitCode !== 0) {
      throw new Error(
        `${name}: upstream history does not contain pinned commit ${pinned}`,
      );
    }

    const expected = git(["rev-parse", "--verify", previous], { cwd })
      .toString()
      .trim();
    const actual = git(["rev-parse", "--verify", `${baseline}:${local}`])
      .toString()
      .trim();

    if (expected !== actual) {
      throw new Error(
        `${name}: local files differ from pinned tree ${expected}`,
      );
    }

    if (verify) {
      console.log(`${name} verified ${pinned}`);
      continue;
    }

    const url = `https://github.com/${repository}/tree/${commit}/${path}`;

    if (
      git(["rev-parse", "--verify", tree], { cwd }).toString().trim() ===
      expected
    ) {
      console.log(`${name} unchanged ${url}`);
      continue;
    }

    validate(tree, name, cwd);

    const patch = git(
      [
        "diff",
        "--binary",
        "--no-ext-diff",
        "--no-textconv",
        "--no-renames",
        "--no-color",
        `--src-prefix=a/${local}/`,
        `--dst-prefix=b/${local}/`,
        previous,
        tree,
        "--",
      ],
      { cwd },
    );
    if (!patch.length) {
      throw new Error(`${name}: missing patch for changed upstream tree`);
    }

    console.log(`${name} changed ${url}`);
    source.commit = commit;
    patches.push(patch);
  }

  if (patches.length) {
    patches.push(manifestPatch(temp));
  }

  return Buffer.concat(patches);
}

function isSkill(name: string): name is SkillName {
  return /^[a-z0-9][a-z0-9-]*$/.test(name) && Object.hasOwn(sources, name);
}

function main(args: string[]) {
  const verify = args.length === 1 && args[0] === "--verify";
  const names =
    verify || (args.length === 1 && args[0] === "--all")
      ? Object.keys(sources)
      : [...new Set(args)];

  if (!names.length || !names.every(isSkill)) {
    throw new Error(
      "Usage: bun run upstream:update <skill...> | --all (see sources.json)",
    );
  }

  const branch = git(["branch", "--show-current"]).toString().trim();

  if (
    (!verify && (!branch || branch === "main")) ||
    git(["rev-parse", "--show-prefix"]).toString().trim()
  ) {
    throw new Error("Run from the repository root on a review branch");
  }

  const paths = names.map(skillPath);
  if (!verify) {
    paths.push("sources.json");
  }

  const status = git([
    "status",
    "--porcelain",
    "--ignored",
    "--",
    ...paths,
  ]).toString();

  const dirty = verify
    ? status.split("\n").some((line) => line && line[1] !== " ")
    : status.length > 0;

  if (dirty) {
    throw new Error(
      "Selected skills or sources.json have local changes. Preserve them before importing.",
    );
  }

  const temp = mkdtempSync(join(tmpdir(), "skills-update-"));

  try {
    const patch = collect(names, temp, verify);

    if (patch.length) {
      git(["apply", "--intent-to-add", "--whitespace=nowarn"], {
        stdin: patch,
      });
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

try {
  main(Bun.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
