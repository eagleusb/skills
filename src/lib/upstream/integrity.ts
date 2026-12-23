import type { Source } from "./sources";
import type { Clone } from "../git/clone";
import { resolveRevision } from "../git/client";
import { skillPath, validateSkill } from "../git/tree";

export class Divergence extends Error {}
export class Drift extends Error {}

export function verifyPin(
  name: string,
  source: Source,
  clone: Clone,
  baseline: string,
) {
  const { commit, path } = source;
  const ancestry = Bun.spawnSync(
    ["git", "merge-base", "--is-ancestor", commit, clone.commit],
    { cwd: clone.dir },
  );
  if (ancestry.exitCode !== 0)
    throw new Divergence(
      `${name}: upstream history does not contain pinned commit ${commit}`,
    );
  const tree = resolveRevision(`${commit}:${path}`, clone.dir);
  if (resolveRevision(`${baseline}:${skillPath(name)}`) !== tree)
    throw new Drift(`${name}: local files differ from pinned tree ${tree}`);
  // Inspect the local Git objects after equality, avoiding remote blob fetches.
  validateSkill(tree, name, process.cwd());
  return tree;
}
