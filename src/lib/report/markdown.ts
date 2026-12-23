import type { Status } from "../upstream/status";

export function render(readme: string, rows: Status[]) {
  const start = "<!-- skillz:start -->",
    end = "<!-- skillz:end -->";
  const before = readme.split(start),
    after = readme.split(end);
  if (before.length !== 2 || after.length !== 2 || !before[1]!.includes(end))
    throw new Error("Invalid README markers");
  const lines = [
    `${rows.filter((r) => r.integrity === "Verified").length}/${rows.length} verified · ${rows.filter((r) => r.update === "Available").length} updates available`,
    "",
    "| Skill | Upstream | Pin | Integrity | Updates |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const row of rows) {
    const { name, repository, commit, path, latest, update, integrity } = row;
    const url = "https://github.com/" + repository;
    const status =
      update === "Available"
        ? `[Available](${url}/compare/${commit}...${latest})`
        : update;
    lines.push(
      `| [${name}](skills/${name}/) | [${repository}](${url}/tree/${commit}/${path}) | [${commit.slice(0, 7)}](${url}/commit/${commit}) | ${integrity === "Verified" ? "✅" : "❌"} ${integrity} | ${status} |`,
    );
  }
  return [before[0] + start, ...lines, end + after[1]].join("\n");
}
