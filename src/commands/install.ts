import { inspect } from "../lib/upstream/status";
import { copy } from "../lib/skills/installation";
export async function install(names: string[]) {
  const rows = await inspect(names, "install");
  for (const row of rows) if (row.error) throw new Error(row.error);
  await copy(rows.map((row) => row.name));
}
