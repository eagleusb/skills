import { globalSkills } from "../lib/skills/lock";
import { inspect } from "../lib/upstream/status";
import { output } from "./check";
export async function verify(global: boolean) {
  if (global) return globalSkills();
  output(await inspect([], "verify"));
}
