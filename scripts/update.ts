import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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

function resolveRevision(revision: string, cwd?: string) {
  return git(["rev-parse", "--verify", revision], { cwd }).toString().trim();
}

function validateSkill(tree: string, name: string, cwd: string) {
  const files = git(["ls-tree", "-rz", tree], { cwd }).toString().split("\0");

  for (const file of files) {
    if (!file) {
      continue;
    }

    const path = file.slice(file.indexOf("\t") + 1);
    const lowerPath = path.toLowerCase();
    const gitPath = lowerPath
      .split("/")
      .some((part) => part.startsWith(".git"));

    if (
      !file.startsWith("100644 blob ") ||
      /[\p{Cc}\\]/u.test(path) ||
      gitPath ||
      lowerPath.endsWith("/skill.md")
    ) {
      throw new Error(
        `Unsupported upstream file in ${name}: ${JSON.stringify(path)}`,
      );
    }
  }

  const markdown = git(["show", `${tree}:SKILL.md`], { cwd }).toString();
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

function skillPath(name: string) {
  return `skills/${name}`;
}

function manifestPatch(temp: string, manifest: typeof sources) {
  // Give both paths one prefix component so git apply handles the entire batch together.
  mkdirSync(join(temp, "old"));
  mkdirSync(join(temp, "new"));
  writeFileSync(
    join(temp, "old/sources.json"),
    git(["show", "HEAD:sources.json"]),
  );
  writeFileSync(
    join(temp, "new/sources.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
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

function validateLocation(name: string, repository: string, path: string) {
  const repoParts = repository.split("/");
  const segments = [...repoParts, ...path.split("/")];

  if (
    repoParts.length !== 2 ||
    segments.some((part) => !/^[\w-][\w.-]*$/.test(part))
  ) {
    throw new Error(`Invalid source for ${name}`);
  }
}

function cloneRepository(repository: string, dir: string): Clone {
  git([
    "clone",
    "--bare",
    "--single-branch",
    "--filter=blob:none",
    "--no-tags",
    `git@github.com:${repository}.git`,
    dir,
  ]);
  return { dir, commit: resolveRevision("HEAD", dir) };
}

function verifyPin(name: SkillName, clone: Clone, baseline: string) {
  const { commit, path } = sources[name];
  const ancestry = Bun.spawnSync(
    ["git", "merge-base", "--is-ancestor", commit, clone.commit],
    { cwd: clone.dir },
  );

  if (ancestry.exitCode !== 0) {
    throw new Error(
      `${name}: upstream history does not contain pinned commit ${commit}`,
    );
  }

  const pinnedTree = resolveRevision(`${commit}:${path}`, clone.dir);
  const localTree = resolveRevision(`${baseline}:${skillPath(name)}`);

  if (localTree !== pinnedTree) {
    throw new Error(
      `${name}: local files differ from pinned tree ${pinnedTree}`,
    );
  }

  return pinnedTree;
}

function skillPatch(name: string, cwd: string, previous: string, next: string) {
  validateSkill(next, name, cwd);
  const local = skillPath(name);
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
      next,
      "--",
    ],
    { cwd },
  );

  if (!patch.length) {
    throw new Error(`${name}: missing patch for changed upstream tree`);
  }

  return patch;
}

function applyChanges(
  temp: string,
  patches: Uint8Array[],
  manifest: typeof sources,
) {
  // Apply the skill files and their pins together only after all checks pass.
  const patch = manifestPatch(temp, manifest);
  git(["apply", "--intent-to-add", "--whitespace=nowarn"], {
    stdin: Buffer.concat([...patches, patch]),
  });
}

function addSkill(args: string[], temp: string) {
  const [, repository, path] = args;
  const name = path?.split("/").at(-1);

  if (args.length !== 3 || !repository || !path || !name || !validName(name)) {
    throw new Error(
      "Usage: bun run upstream:add <owner/repo> <skill-directory>",
    );
  }

  validateLocation(name, repository, path);

  if (Object.hasOwn(sources, name) || existsSync(skillPath(name))) {
    throw new Error(`Skill already exists: ${name}`);
  }

  checkWorkspace([name], false);
  const { dir, commit } = cloneRepository(repository, join(temp, "upstream"));
  const tree = resolveRevision(`${commit}:${path}`, dir);
  // With empty stdin, mktree gives us a baseline for an all-new directory.
  const emptyTree = git(["mktree"], { cwd: dir }).toString().trim();
  const patch = skillPatch(name, dir, emptyTree, tree);
  const manifest = { ...sources, [name]: { repository, path, commit } };
  applyChanges(temp, [patch], manifest);
  console.log(
    `${name} added https://github.com/${repository}/tree/${commit}/${path}`,
  );
}

function processSkills(names: SkillName[], temp: string, verify: boolean) {
  const baseline = verify ? git(["write-tree"]).toString().trim() : "HEAD";
  const clones = new Map<string, Clone>();
  const patches = [];

  for (const name of names) {
    const source = sources[name];
    const { repository, path, commit } = source;
    validateLocation(name, repository, path);

    if (typeof commit !== "string" || !/^[0-9a-f]{40}$/.test(commit)) {
      throw new Error(`Invalid source for ${name}: expected a full commit SHA`);
    }

    let clone = clones.get(repository);

    if (!clone) {
      clone = cloneRepository(repository, join(temp, String(clones.size)));
      clones.set(repository, clone);
    }

    const pinnedTree = verifyPin(name, clone, baseline);

    if (verify) {
      console.log(`${name} verified ${source.commit}`);
      continue;
    }

    const url = `https://github.com/${repository}/tree/${clone.commit}/${path}`;
    const latestTree = resolveRevision(`${clone.commit}:${path}`, clone.dir);

    if (latestTree === pinnedTree) {
      console.log(`${name} unchanged ${url}`);
      continue;
    }

    patches.push(skillPatch(name, clone.dir, pinnedTree, latestTree));
    source.commit = clone.commit;
    console.log(`${name} changed ${url}`);
  }

  if (patches.length) {
    applyChanges(temp, patches, sources);
  }
}

function validName(name: string) {
  return /^[a-z0-9][a-z0-9-]*$/.test(name);
}

function isSkill(name: string): name is SkillName {
  return validName(name) && Object.hasOwn(sources, name);
}

function checkWorkspace(names: string[], verify: boolean) {
  if (git(["rev-parse", "--show-prefix"]).toString().trim()) {
    throw new Error("Run from the repository root");
  }

  const paths = names.map(skillPath);

  if (!verify) {
    const branch = git(["branch", "--show-current"]).toString().trim();

    if (!branch || branch === "main") {
      throw new Error("Run updates on a review branch");
    }

    paths.push("sources.json");
  }

  const status = git([
    "status",
    "--porcelain",
    "--ignored",
    "--",
    ...paths,
  ]).toString();

  // Verification accepts staged changes. The second porcelain column tracks the working tree.
  const dirty = verify
    ? status.split("\n").some((line) => line && line[1] !== " ")
    : status.length > 0;

  if (dirty) {
    throw new Error(
      "Selected skills or sources.json have local changes. Preserve them before importing.",
    );
  }
}

function main(args: string[]) {
  const temp = mkdtempSync(join(tmpdir(), "skills-update-"));
  try {
    if (args[0] === "--add") {
      addSkill(args, temp);
      return;
    }

    const verify = args.length === 1 && args[0] === "--verify";
    const updateAll = args.length === 1 && args[0] === "--all";
    const names =
      verify || updateAll ? Object.keys(sources) : [...new Set(args)];

    if (!names.length || !names.every(isSkill)) {
      throw new Error(
        "Usage: bun run upstream:update <skill...> | --all (see sources.json)",
      );
    }

    checkWorkspace(names, verify);
    processSkills(names, temp, verify);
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
