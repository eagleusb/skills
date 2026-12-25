import { git } from "./client";
export function validateSkill(tree: string, name: string, cwd: string) {
  const files = git(["ls-tree", "-rz", tree], { cwd }).toString().split("\0");

  const blobs = new Map<string, string>();
  for (const file of files) {
    if (!file) {
      continue;
    }

    const path = file.slice(file.indexOf("\t") + 1);
    const lowerPath = path.toLowerCase();
    const gitPath = lowerPath
      .split("/")
      .some((part) => part.startsWith(".git"));

    if (
      !file.startsWith("100644 blob ") ||
      /[\p{Cc}\\]/u.test(path) ||
      gitPath ||
      lowerPath.endsWith("/skill.md")
    ) {
      throw new Error(
        `Unsupported upstream file in ${name}: ${JSON.stringify(path)}`,
      );
    }
    blobs.set(path, file.slice("100644 blob ".length, file.indexOf("\t")));
  }

  const markdown = git(["show", `${tree}:SKILL.md`], { cwd }).toString();
  const [prefix, header, body] = markdown.split(/^---\s*$/m, 3);
  const metadata: unknown = header && Bun.YAML.parse(header);

  if (
    prefix !== "" ||
    body === undefined ||
    typeof metadata !== "object" ||
    metadata === null ||
    !("name" in metadata) ||
    metadata.name !== name
  ) {
    throw new Error(`Invalid SKILL.md for ${name}`);
  }
  return blobs;
}

export function skillPath(name: string) {
  return `skills/${name}`;
}
