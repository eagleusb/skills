import { readCheckout } from "../lib/skills/discovery";
export async function list() {
  console.log([...(await readCheckout()).names].sort().join("\n"));
}
