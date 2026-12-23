import { $ } from "bun";

export async function query(args: string[], cwd = process.cwd()) {
  const result = await $`git ${args}`.cwd(cwd).quiet();
  return result.text().trimEnd();
}

export function git(
  args: string[],
  options: { cwd?: string; stdin?: Uint8Array } = {},
) {
  const result = Bun.spawnSync(["git", ...args], {
    stdin: "ignore",
    ...options,
  });

  if (result.exitCode !== 0) {
    throw new Error(result.stderr.toString().trim() || "Git command failed");
  }

  return result.stdout;
}

export function resolveRevision(revision: string, cwd?: string) {
  return git(["rev-parse", "--verify", "--end-of-options", revision], { cwd })
    .toString()
    .trim();
}
