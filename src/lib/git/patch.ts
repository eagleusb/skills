import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { git } from "./client";
import { validateSkill, skillPath } from "./tree";
import type { Sources } from "../upstream/sources";
function manifestPatch(temp: string, manifest: Sources) {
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

export function skillPatch(
  name: string,
  cwd: string,
  previous: string,
  next: string,
) {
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

export function applyChanges(
  temp: string,
  patches: Uint8Array[],
  manifest: Sources,
) {
  // Apply the skill files and their pins together only after all checks pass.
  const patch = manifestPatch(temp, manifest);
  git(["apply", "--intent-to-add", "--whitespace=nowarn"], {
    stdin: Buffer.concat([...patches, patch]),
  });
}
