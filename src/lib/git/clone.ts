import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { git, resolveRevision } from "./client";

export type Clone = { dir: string; commit: string };
function cloneRepository(repository: string, dir: string): Clone {
  git([
    "clone",
    "--bare",
    "--single-branch",
    "--filter=blob:none",
    "--no-tags",
    process.env.SKILLZ_HTTPS === "1"
      ? `https://github.com/${repository}.git`
      : `git@github.com:${repository}.git`,
    dir,
  ]);
  return { dir, commit: resolveRevision("HEAD", dir) };
}

export type Session = { temp: string; clone: (repository: string) => Clone };

export async function withSession<T>(run: (session: Session) => Promise<T>) {
  const temp = mkdtempSync(join(tmpdir(), "skillz-"));
  const clones = new Map<string, Clone | Error>();
  function clone(repository: string) {
    let result = clones.get(repository);
    if (!result) {
      try {
        result = cloneRepository(repository, join(temp, String(clones.size)));
      } catch (error) {
        result = error instanceof Error ? error : new Error(String(error));
      }
      clones.set(repository, result);
    }
    if (result instanceof Error) throw result;
    return result;
  }
  try {
    return await run({ temp, clone });
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
