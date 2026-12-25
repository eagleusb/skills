import { embedded, type Bundle } from "./lib/skills/bundle";
import meow from "meow";
import { add } from "./commands/add";
import { update } from "./commands/update";
import { check } from "./commands/check";
import { install } from "./commands/install";
import { list } from "./commands/list";
import { verify } from "./commands/verify";
import { report } from "./commands/report";
import { withSession } from "./lib/git/clone";

declare const SKILLZ_VERSION: string;
const version = typeof SKILLZ_VERSION === "undefined" ? "dev" : SKILLZ_VERSION;
const cli = meow(
  `
 Usage
   skillz list
   skillz add <owner/repo> <path>
   skillz update <skill...> | --all
   skillz install <skill...> | --all
   skillz check [skill...] [--json]
   skillz verify [--global]
   skillz report

 Use --checkout with list, install or verify --global to use the local checkout.
`,
  {
    importMeta: import.meta,
    pkg: { name: "skillz", version },
    version,
    allowUnknownFlags: false,
    flags: {
      checkout: { type: "boolean" },
      all: { type: "boolean" },
      global: { type: "boolean" },
      json: { type: "boolean" },
    },
  },
);

async function main(bundle?: Bundle) {
  const [verb, ...names] = cli.input;
  const { all = false, global = false, json = false } = cli.flags;
  const selection = verb === "update" || verb === "install";
  const portable = verb === "list" || verb === "install" || (verb === "verify" && global);
  if (
    (cli.flags.checkout && !portable) ||
    (json && verb !== "check") ||
    (global && verb !== "verify") ||
    (all && !selection) ||
    (selection && all === Boolean(names.length)) ||
    (!selection && verb !== "add" && verb !== "check" && names.length)
  )
    return cli.showHelp(1);
  if (bundle && portable && !cli.flags.checkout)
    return embedded(bundle, verb, names);
  switch (verb) {
    case "list":
      return list();
    case "add":
      return withSession((session) => add(names, session));
    case "update":
      return withSession((session) => update(names, session));
    case "install":
      return install(names);
    case "verify":
      return verify(global);
    case "check":
      return check(names, json);
    case "report":
      return report();
    default:
      return cli.showHelp(1);
  }
}
export async function run(bundle?: Bundle) {
  try {
    await main(bundle);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

if (import.meta.main) await run();
