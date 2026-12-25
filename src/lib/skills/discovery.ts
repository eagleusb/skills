import { resolveSource } from "skills";

export async function readCheckout(root = ".") {
  const checkout = await resolveSource(root);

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
