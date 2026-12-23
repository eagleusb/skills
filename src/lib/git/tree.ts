import { git } from "./client";
export function validateSkill(tree: string, name: string, cwd: string) {
  const files = git(["ls-tree", "-rz", tree], { cwd }).toString().split("\0");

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
}

export function skillPath(name: string) {
  return `skills/${name}`;
}
