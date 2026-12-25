import { listSkills } from "skills";
import { readCheckout } from "./discovery";
import { compare } from "./installation";
async function verifyLockfile(path: string, expected: ReadonlySet<string>) {
  // listSkills skips malformed lock entries and normalizes some names.
  const lock = await Bun.file(path).json();
  const names = Object.keys(lock.skills);

  if (
    names.length !== expected.size ||
    names.some((name) => !expected.has(name))
  ) {
    throw new Error("Global lockfile names differ from the checkout");
  }
}

export async function globalSkills(root = ".") {
  const checkout = await readCheckout(root);
  const { skills, lockFiles } = await listSkills({ scope: "global" });
  await verifyLockfile(lockFiles.global, checkout.names);

  const missing = new Set(checkout.names);

  for (const skill of skills) {
    if (!missing.has(skill.name)) {
      throw new Error(`Unexpected global skill: ${skill.name}`);
    }

    if (skill.status !== "tracked") {
      throw new Error(`${skill.name} is ${skill.status}`);
    }

    if (skill.lock?.sourceType !== "local" || skill.source !== checkout.url) {
      throw new Error(`${skill.name} points to a different source`);
    }

    await compare(skill.name, skill.path, root);
    missing.delete(skill.name);
  }

  if (missing.size) {
    throw new Error(`Missing global skills: ${[...missing].join(", ")}`);
  }

  console.log(
    `Verified ${skills.length} global skill sources against ${checkout.url}`,
  );
}
