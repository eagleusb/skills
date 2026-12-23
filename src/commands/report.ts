import { inspect } from "../lib/upstream/status";
import { render } from "../lib/report/markdown";
import { output } from "./check";
export async function report() {
  const rows = await inspect([], "check");
  const file = Bun.file("README.md");
  const previous = await file.text();
  const next = render(previous, rows);
  if (previous !== next) await Bun.write(file, next);
  output(rows);
}
