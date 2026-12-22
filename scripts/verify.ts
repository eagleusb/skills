import { listSkills, resolveSource } from "skills";

async function verify() {
  const checkout = await resolveSource(".");

  try {
    const { skills, lockFiles } = await listSkills({ scope: "global" });
    const expected = new Set<string>();

    for (const skill of checkout.skills) {
      if (skill.path !== `skills/${skill.name}` || skill.duplicates?.length) {
        throw new Error(`Unexpected or duplicate skill path for ${skill.name}`);
      }

      expected.add(skill.name);
    }

    if (!expected.size) {
      throw new Error("No local skills found");
    }

    // listSkills skips malformed lock entries and normalizes some names.
    // Check the exact keys as well so those entries cannot evade verification.
    const lock = await Bun.file(lockFiles.global).json();
    const keys = Object.keys(lock.skills);

    if (
      keys.length !== expected.size ||
      keys.some((name) => !expected.has(name))
    ) {
      throw new Error("Global lockfile names differ from the checkout");
    }

    for (const skill of skills) {
      if (!expected.delete(skill.name)) {
        throw new Error(`Unexpected global skill: ${skill.name}`);
      }

      if (
        skill.status !== "tracked" ||
        skill.lock?.sourceType !== "local" ||
        skill.source !== checkout.source.url
      ) {
        throw new Error(
          `${skill.name} is ${skill.status} or points to a different source`,
        );
      }
    }

    if (expected.size) {
      throw new Error(`Missing global skills: ${[...expected].join(", ")}`);
    }

    console.log(
      `Verified ${skills.length} global skill sources against ${checkout.source.url}`,
    );
  } finally {
    await checkout.dispose();
  }
}

try {
  await verify();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
