import { readdir, lstat } from "node:fs/promises";
import { join } from "node:path";
import { installSkills } from "skills";
import { skillPath } from "../git/tree";
import { readCheckout } from "./discovery";

async function files(root: string, source: boolean) {
  const hashes = new Map<string, string>();
  async function walk(dir: string) {
    for (const entry of await readdir(join(root, dir), {
      withFileTypes: true,
    })) {
      // Mirror the copy exclusions of skills 1.12.2 on the source side.
      if (
        source &&
        (entry.name === "metadata.json" ||
          (entry.isDirectory() &&
            [".git", "__pycache__", "__pypackages__"].includes(entry.name)))
      )
        continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) {
        const hash = new Bun.CryptoHasher("sha256");
        for await (const chunk of Bun.file(join(root, path)).stream())
          hash.update(chunk);
        hashes.set(path, hash.digest("hex"));
      } else throw new Error("Unsupported file: " + path);
    }
  }
  if (!(await lstat(root)).isDirectory())
    throw new Error("Expected directory: " + root);
  await walk("");
  return hashes;
}

export async function compare(name: string, path: string, root: string) {
  const expected = await files(join(root, skillPath(name)), true);
  const actual = await files(path, false);
  if (
    expected.size !== actual.size ||
    [...expected].some(([file, hash]) => actual.get(file) !== hash)
  )
    throw new Error(name + ": installed files differ from checkout");
}

export async function copy(names: string[], root = ".") {
  const checkout = await readCheckout(root);
  if (names.some((name) => !checkout.names.has(name)))
    throw new Error("Skill missing from discovery");
  const result = await installSkills(root, {
    telemetry: false,
    scope: "global",
    agents: ["universal"],
    mode: "copy",
    skills: names,
  });
  if (result.failed.length || result.installed.length !== names.length)
    throw new Error(
      "Incomplete installation: " + JSON.stringify(result.failed),
    );
  console.log("Installed", names.join(", "));
}
