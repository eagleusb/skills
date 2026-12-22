# Skills

This local checkout of `eagleusb/skills` is the sole source for my global skills.
Codex, `agy` and `vibe-cli` share the same installation in `~/.agents/skills/`.

## Architecture

```text
Upstream repositories → reviewed changes in this checkout → ~/.agents/skills/
```

Skills and their supporting files live in [skills/](skills/). Repository tooling
and tests live in [scripts/](scripts/) and [tests/](tests/). Installation copies
the skills, so editing the checkout leaves active skills unchanged.

## Installation

Run from the repository root. Check the working tree first because the CLI
includes uncommitted changes. Save any local edits to installed skills before
replacing them.

```sh
git status --short
bun install --frozen-lockfile
bun run skills:list
bun run skills:install '*'
bun run skills:verify
```

If prompted, select only the shared `~/.agents/skills/` destination.
To refresh one skill, run `bun run skills:install gcloud`.
The verification task uses the [Skills API](https://github.com/vercel-labs/skills/blob/v1.12.2/docs/api.md)
to check that the global installation and lockfile match this checkout's skill
names and source. It does not compare the contents of installed files.

## Additions

On a review branch, pass the GitHub repository and the directory containing
`SKILL.md`. The directory name must match the skill's frontmatter name.

```sh
git switch -c add/example
bun run upstream:add owner/repo skills/example
git diff
```

The task fetches the default branch over SSH and adds `skills/example/` and
its full commit SHA in `sources.json` for review. It leaves the global
installation untouched. After reviewing the files, stage and verify them.

```sh
git add skills/example sources.json
bun run upstream:verify
bun run skills:list
```

## Updates

[sources.json](sources.json) pins each managed skill to a GitHub repository,
directory and full commit SHA. Verification and updates require SSH access
to GitHub (`git@github.com`).

Run `bun run upstream:verify` to compare indexed skills with their pinned
Git trees, including file modes. The check rejects unstaged skill changes.

Start updates from a committed baseline.

```sh
git switch -c update/skills
bun run upstream:update gcloud gh-stack
git diff
```

Use `bun run upstream:update --all` instead to refresh every mapped skill.
The updater checks that each selected skill matches its pin and that the pin
is an ancestor of the upstream default branch. It applies the changed files
and their new pins in one unstaged patch. Unchanged skills keep their pins.
It refuses dirty skill directories, local manifest edits, symlinks, executable
files and submodules.

Pins identify content but do not authenticate publishers. Review repository
and path changes alongside instructions, scripts, dependencies and permissions.
Include the printed commit links in the pull request. After merging, refresh the
global installation from a clean checkout of `main`.

`skills update` skips local sources. Reinstalling also leaves previously installed
skills that have been removed from the checkout. Review those separately.

[Skills CLI reference](https://github.com/vercel-labs/skills/blob/v1.12.2/docs/commands.md)
