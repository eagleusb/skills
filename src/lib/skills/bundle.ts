import { mkdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { validName, type Sources } from "../upstream/sources";
import { copy } from "./installation";
import { globalSkills } from "./lock";

export type Bundle = { data: string; digest: string };

export function validatePath(path: string) {
  if (
    /[\p{Cc}\\:]/u.test(path) ||
    path.split("/").some((part) => !part || part === "." || part === "..")
  ) throw new Error("Unsafe embedded skill path");
}

export async function embedded(bundle: Bundle, verb: string, selected: string[]) {
  if (Bun.SHA256.hash(bundle.data, "hex") !== bundle.digest)
    throw new Error("Embedded skills failed integrity check");
  const { sources, files }: { sources: Sources; files: [string, string][] } =
    JSON.parse(bundle.data);
  const names = Object.keys(sources).sort();
  if (verb === "list") return console.log(names.join("\n"));
  const wanted = new Set(selected.length ? selected : names);
  for (const name of wanted)
    if (!validName(name) || !Object.hasOwn(sources, name))
      throw new Error("Unknown or missing skill");

  // The Skills lock records the absolute source path. Recreate it exclusively
  // for each operation and never reuse a pre-existing directory or symlink.
  const root = join(homedir(), ".skillz-" + bundle.digest);
  await mkdir(root, { mode: 0o700 });
  try {
    for (const [path, content] of files) {
      validatePath(path);
      if (!wanted.has(path.split("/")[0]!)) continue;
      const file = join(root, "skills", path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(content, "base64"), { flag: "wx" });
    }
    if (verb === "verify") return await globalSkills(root);
    await copy([...wanted], root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
