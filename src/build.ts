import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { git, resolveRevision } from "./lib/git/client";
import { skillPath, validateSkill } from "./lib/git/tree";
import { withSession } from "./lib/git/clone";
import { verifyPin } from "./lib/upstream/integrity";
import { workspace } from "./lib/upstream/sources";
import { validatePath } from "./lib/skills/bundle";

const { baseline, names, sources } = await workspace("install");

// The release workflow exports SKILLZ_VERSION for both build targets.
if (process.env.SKILLZ_VERSION) {
  process.env.SKILLZ_HTTPS ??= "1";
  await withSession(async ({ clone }) => {
    for (const name of names) {
      const source = sources[name]!;
      verifyPin(name, source, clone(source.repository), baseline);
    }
  });
}

const files: [string, string][] = [];
for (const name of names) {
  const tree = resolveRevision(`${baseline}:${skillPath(name)}`);
  for (const [path, oid] of validateSkill(tree, name, process.cwd())) {
    validatePath(path);
    const bytes = git(["cat-file", "blob", oid]);
    files.push([`${name}/${path}`, bytes.toString("base64")]);
  }
}

// Import inert data as text. Never feed upstream files to the module loader.
const data = JSON.stringify({ sources, files });
const digest = Bun.SHA256.hash(data, "hex");
await mkdir("dist", { recursive: true });
const dir = await mkdtemp("dist/build-");
try {
  await Bun.write(`${dir}/skills.txt`, data);
  await Bun.write(`${dir}/main.ts`, `
    import data from "./skills.txt" with { type: "text" };
    import { run } from "../../src/skillz";
    await run({ data, digest: "${digest}" });
  `);
  const result = Bun.spawnSync([
    process.execPath, "compile", "--trim", "--no-compile-autoload-dotenv",
    `${dir}/main.ts`, "--outfile", "dist/skillz", ...Bun.argv.slice(2),
  ], { stdout: "inherit", stderr: "inherit" });
  if (result.exitCode !== 0) throw new Error("Compilation failed");
} finally {
  await rm(dir, { recursive: true, force: true });
}
