import { inspect, type Status } from "../lib/upstream/status";

export function output(rows: Status[], json = false) {
  if (json) console.log(JSON.stringify(rows, null, 2));
  else
    for (const row of rows) {
      if (row.error) console.error(row.name, row.error);
      else
        console.log(
          row.name,
          row.commit,
          row.integrity,
          row.update === "Unknown" ? "" : row.update,
        );
    }
  if (rows.some((row) => row.integrity !== "Verified")) process.exitCode = 1;
}
export async function check(names: string[], json: boolean) {
  output(await inspect(names, "check"), json);
}
