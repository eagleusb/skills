import { query, resolveRevision } from "../git/client";
import { skillPath } from "../git/tree";

export type Source = { repository: string; path: string; commit: string };
export type Sources = Record<string, Source>;
export function validateLocation(
  name: string,
  repository: string,
  path: string,
) {
  const repoParts = repository.split("/");
  const segments = [...repoParts, ...path.split("/")];

  if (
    repoParts.length !== 2 ||
    segments.some((part) => !/^[\w-][\w.-]*$/.test(part))
  ) {
    throw new Error(`Invalid source for ${name}`);
  }
}

export function validName(name: string) {
  return /^[a-z0-9][a-z0-9-]*$/.test(name);
}

export async function workspace(
  mode: "edit" | "index" | "install",
  selected: string[] = [],
  adding = false,
) {
  if (await query(["rev-parse", "--show-prefix"]))
    throw new Error("Run from the repository root");
  if (mode === "edit") {
    const branch = await query(["branch", "--show-current"]);
    if (!branch || branch === "main")
      throw new Error("Run updates on a review branch");
  }
  if (!selected.every(validName)) throw new Error("Invalid skill name");
  const paths = selected.length ? selected.map(skillPath) : ["skills"];
  const status = await query([
    "status",
    "--porcelain",
    "--ignored",
    "--",
    "sources.json",
    ...paths,
  ]);
  if (
    mode === "index"
      ? status.split("\n").some((line) => line && line[1] !== " ")
      : status
  )
    throw new Error(
      "Selected skills or sources.json have local changes. Preserve them before importing.",
    );
  const baseline = mode === "index" ? await query(["write-tree"]) : resolveRevision("HEAD");
  const sources: Sources = JSON.parse(
    await query(["show", baseline + ":sources.json"]),
  );
  if (!sources || Array.isArray(sources) || typeof sources !== "object")
    throw new Error("Invalid sources.json");
  const all = Object.keys(sources);
  for (const [name, source] of Object.entries(sources)) {
    if (
      !validName(name) ||
      !source ||
      typeof source.repository !== "string" ||
      typeof source.path !== "string" ||
      typeof source.commit !== "string" ||
      !/^[a-f0-9]{40}$/.test(source.commit)
    )
      throw new Error("Invalid source for " + name);
    validateLocation(name, source.repository, source.path);
  }
  const names = selected.length ? [...new Set(selected)] : all.sort();
  if (
    !adding &&
    (!names.length || !names.every((name) => Object.hasOwn(sources, name)))
  )
    throw new Error("Unknown or missing skill");
  if (all.length) {
    const entries = (
      await query(["ls-tree", "--name-only", baseline + ":skills"])
    ).split("\n");
    if (
      entries.length !== all.length ||
      entries.some((name) => !Object.hasOwn(sources, name))
    )
      throw new Error("Skill inventory differs from sources.json");
  }
  return { sources, names, baseline };
}
