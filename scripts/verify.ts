import { listSkills, resolveSource } from "skills";

async function readCheckout() {
  const checkout = await resolveSource(".");

  try {
    const names = new Set<string>();

    for (const skill of checkout.skills) {
      if (skill.path !== `skills/${skill.name}` || skill.duplicates?.length) {
        throw new Error(`Unexpected or duplicate skill path for ${skill.name}`);
      }

      names.add(skill.name);
    }

    if (!names.size) {
      throw new Error("No local skills found");
    }

    return { names, url: checkout.source.url };
  } finally {
    await checkout.dispose();
  }
}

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

async function verify() {
  const checkout = await readCheckout();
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

    missing.delete(skill.name);
  }

  if (missing.size) {
    throw new Error(`Missing global skills: ${[...missing].join(", ")}`);
  }

  console.log(
    `Verified ${skills.length} global skill sources against ${checkout.url}`,
  );
}

try {
  await verify();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
