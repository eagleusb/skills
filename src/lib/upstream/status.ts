import { withSession } from "../git/clone";
import { resolveRevision } from "../git/client";
import { workspace, type Source } from "./sources";
import { verifyPin, Divergence, Drift } from "./integrity";

export type Status = Source & {
  name: string;
  integrity: "Verified" | "Drift" | "Diverged" | "Error";
  update: "Available" | "Current" | "Unknown";
  latest?: string;
  error?: string;
};

export async function inspect(
  selected: string[],
  mode: "check" | "verify" | "install",
) {
  const { sources, names, baseline } = await workspace(
    mode === "install" ? "install" : "index",
    selected,
  );
  return withSession(async ({ clone }) =>
    names.map((name): Status => {
      const source = sources[name]!;
      const { repository, path, commit } = source;
      const row: Status = {
        repository,
        path,
        commit,
        name,
        integrity: "Verified",
        update: "Unknown",
      };
      try {
        const upstream = clone(source.repository);
        const tree = verifyPin(name, source, upstream, baseline);
        if (mode === "check") {
          row.latest = upstream.commit;
          const latest = resolveRevision(
            upstream.commit + ":" + source.path,
            upstream.dir,
          );
          row.update = latest === tree ? "Current" : "Available";
        }
      } catch (error) {
        row.integrity =
          error instanceof Drift
            ? "Drift"
            : error instanceof Divergence
              ? "Diverged"
              : "Error";
        row.error = error instanceof Error ? error.message : String(error);
      }
      return row;
    }),
  );
}
