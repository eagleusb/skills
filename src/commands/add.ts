import { existsSync } from "node:fs";
import { git, resolveRevision } from "../lib/git/client";
import { skillPath } from "../lib/git/tree";
import { applyChanges, skillPatch } from "../lib/git/patch";
import {
  validName,
  validateLocation,
  workspace,
} from "../lib/upstream/sources";
import type { Session } from "../lib/git/clone";
export async function add(args: string[], { temp, clone }: Session) {
  const [repository, path] = args;
  const name = path?.split("/").at(-1);

  if (args.length !== 2 || !repository || !path || !name || !validName(name)) {
    throw new Error("Usage: skillz add <owner/repo> <skill-directory>");
  }

  validateLocation(name, repository, path);
  if (existsSync(skillPath(name)))
    throw new Error("Skill already exists: " + name);

  const { sources } = await workspace("edit", [name], true);
  if (Object.hasOwn(sources, name)) {
    throw new Error(`Skill already exists: ${name}`);
  }

  const { dir, commit } = clone(repository);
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
