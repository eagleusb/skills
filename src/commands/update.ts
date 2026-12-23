import { resolveRevision } from "../lib/git/client";
import type { Session } from "../lib/git/clone";
import { skillPatch, applyChanges } from "../lib/git/patch";
import { workspace } from "../lib/upstream/sources";
import { verifyPin } from "../lib/upstream/integrity";

export async function update(selected: string[], { temp, clone }: Session) {
  const { names, sources, baseline } = await workspace("edit", selected);
  const patches = [];
  const messages = [];
  for (const name of names) {
    const source = sources[name]!;
    const upstream = clone(source.repository);
    const pinned = verifyPin(name, source, upstream, baseline);
    const latest = resolveRevision(
      upstream.commit + ":" + source.path,
      upstream.dir,
    );
    if (pinned !== latest) {
      patches.push(skillPatch(name, upstream.dir, pinned, latest));
      source.commit = upstream.commit;
    }
    messages.push(
      `${name} ${pinned === latest ? "unchanged" : "changed"} https://github.com/${source.repository}/tree/${upstream.commit}/${source.path}`,
    );
  }
  if (patches.length) applyChanges(temp, patches, sources);
  console.log(messages.join("\n"));
}
