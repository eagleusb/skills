# Skills

[![Skills integrity](https://github.com/eagleusb/skills/actions/workflows/skills.yml/badge.svg?branch=main)](https://github.com/eagleusb/skills/actions/workflows/skills.yml)

This repository supplies the shared installation in `~/.agents/skills/` for Codex,
`agy` and `vibe-cli`. Each directory under [skills/](skills/) is a reviewed copy
of a GitHub directory pinned in [sources.json](sources.json).

```text
Usage
  skillz list [--checkout]
  skillz add <owner/repo> <path>
  skillz update <skill...> | --all
  skillz install <skill...> | --all [--checkout]
  skillz check [skill...] [--json]
  skillz verify [--global [--checkout]]
  skillz report
```

## Upstream Status

<!-- skillz:start -->
22/22 verified · 2 updates available

| Skill | Upstream | Pin | Integrity | Updates |
| --- | --- | --- | --- | --- |
| [chrome-extensions](skills/chrome-extensions/) | [googlechrome/modern-web-guidance](https://github.com/googlechrome/modern-web-guidance/tree/9e70fa4c808b52364eb85c645e261523231176f6/skills/chrome-extensions) | [9e70fa4](https://github.com/googlechrome/modern-web-guidance/commit/9e70fa4c808b52364eb85c645e261523231176f6) | ✅ Verified | Current |
| [cloud-run-basics](skills/cloud-run-basics/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/cloud-run-basics) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [cloud-sql-basics](skills/cloud-sql-basics/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/cloud-sql-basics) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [context7-mcp](skills/context7-mcp/) | [upstash/context7](https://github.com/upstash/context7/tree/32dccfd687e29a37919e44bcca85487b3e356590/skills/context7-mcp) | [32dccfd](https://github.com/upstash/context7/commit/32dccfd687e29a37919e44bcca85487b3e356590) | ✅ Verified | Current |
| [gcloud](skills/gcloud/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/gcloud) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [gh-actions-lock](skills/gh-actions-lock/) | [github/gh-actions-lock](https://github.com/github/gh-actions-lock/tree/0f2448c295a1595a53f7a1c341e28099bbddf69f/skills/gh-actions-lock) | [0f2448c](https://github.com/github/gh-actions-lock/commit/0f2448c295a1595a53f7a1c341e28099bbddf69f) | ✅ Verified | Current |
| [gh-stack](skills/gh-stack/) | [github/gh-stack](https://github.com/github/gh-stack/tree/80b6d6e910cc1b7eaa26b961d7721ade21084fed/skills/gh-stack) | [80b6d6e](https://github.com/github/gh-stack/commit/80b6d6e910cc1b7eaa26b961d7721ade21084fed) | ✅ Verified | Current |
| [git-commit](skills/git-commit/) | [github/awesome-copilot](https://github.com/github/awesome-copilot/tree/e24be77e6f203409cf99ab7d5a67e1540cb386d3/skills/git-commit) | [e24be77](https://github.com/github/awesome-copilot/commit/e24be77e6f203409cf99ab7d5a67e1540cb386d3) | ✅ Verified | [Available](https://github.com/github/awesome-copilot/compare/e24be77e6f203409cf99ab7d5a67e1540cb386d3...a76e5d427864407dd014a49602153da65083da3e) |
| [gke-basics](skills/gke-basics/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/gke-basics) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [gke-cost-optimization](skills/gke-cost-optimization/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/gke-cost-optimization) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-solution-architecture](skills/google-cloud-solution-architecture/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-solution-architecture) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-storage-basics](skills/google-cloud-storage-basics/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-storage-basics) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-storage-bucket-architect](skills/google-cloud-storage-bucket-architect/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-storage-bucket-architect) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-waf-cost-optimization](skills/google-cloud-waf-cost-optimization/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-waf-cost-optimization) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-waf-operational-excellence](skills/google-cloud-waf-operational-excellence/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-waf-operational-excellence) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-waf-performance-optimization](skills/google-cloud-waf-performance-optimization/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-waf-performance-optimization) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-waf-reliability](skills/google-cloud-waf-reliability/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-waf-reliability) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [google-cloud-waf-security](skills/google-cloud-waf-security/) | [google/skills](https://github.com/google/skills/tree/51508b37f2ee6562136e8a31a8fc980e194d832a/skills/cloud/google-cloud-waf-security) | [51508b3](https://github.com/google/skills/commit/51508b37f2ee6562136e8a31a8fc980e194d832a) | ✅ Verified | Current |
| [microsandbox](skills/microsandbox/) | [superradcompany/skills](https://github.com/superradcompany/skills/tree/9342eec87c8da0808b052eb90e4717810bff3c6d/microsandbox) | [9342eec](https://github.com/superradcompany/skills/commit/9342eec87c8da0808b052eb90e4717810bff3c6d) | ✅ Verified | Current |
| [modern-web-guidance](skills/modern-web-guidance/) | [googlechrome/modern-web-guidance](https://github.com/googlechrome/modern-web-guidance/tree/f86bda736bdb4cf7391e097b74adb0c2c8b700d0/skills/modern-web-guidance) | [f86bda7](https://github.com/googlechrome/modern-web-guidance/commit/f86bda736bdb4cf7391e097b74adb0c2c8b700d0) | ✅ Verified | Current |
| [rendercv](skills/rendercv/) | [rendercv/rendercv-skill](https://github.com/rendercv/rendercv-skill/tree/3795c13735aa1deda2022e1774879d7f1c595efd/skills/rendercv) | [3795c13](https://github.com/rendercv/rendercv-skill/commit/3795c13735aa1deda2022e1774879d7f1c595efd) | ✅ Verified | [Available](https://github.com/rendercv/rendercv-skill/compare/3795c13735aa1deda2022e1774879d7f1c595efd...8827ed90076b85bb0054307415ed24c0e9083326) |
| [terraform-style-guide](skills/terraform-style-guide/) | [hashicorp/agent-skills](https://github.com/hashicorp/agent-skills/tree/5e30fa5c867ba6777c37e4206babfd08049c396f/plugins/terraform/skills/terraform-style-guide) | [5e30fa5](https://github.com/hashicorp/agent-skills/commit/5e30fa5c867ba6777c37e4206babfd08049c396f) | ✅ Verified | Current |
<!-- skillz:end -->

## Install

### CLI binary

Download the matching archive and `SHA256SUMS` from [Releases](https://github.com/eagleusb/skills/releases):

```sh
grep ' skillz-linux-x64.tar.gz$' SHA256SUMS | sha256sum --check
tar -xzf skillz-linux-x64.tar.gz
install -Dm755 skillz "$HOME/.local/bin/skillz"
```

### Skills

The binary verifies the embedded data against its SHA-256 digest and uses the
[Vercel Skills API](https://github.com/vercel-labs/skills/blob/v1.12.2/docs/api.md)
to copy files to the universal global destination:

```sh
skillz list
skillz install --all
skillz verify --global
```

Use `skillz install gcloud` to refresh a subset. Global verification checks the
entire inventory, lockfile, source and installed file contents using SHA-256.

The lockfile identifies the bundle by its temporary source directory
`~/.skillz-<digest>`. The CLI creates it privately, refuses existing paths
and removes it after use.

## Maintenance

### Checkout and source

Run maintenance commands from the Git checkout root. Pass `--checkout` to
`list`, `install` or `verify --global` to use clean local files verified
against upstream pins. GitHub access defaults to SSH; set `SKILLZ_HTTPS=1` for
HTTPS.

To run from source, install Bun 1.5.0, run `bun install --frozen-lockfile` and
substitute `bun run skillz` (source runs always use the checkout).

### Check and report

- `skillz check`: compare the Git index to pinned upstream trees and check for
  default-branch updates (pass `--json` for automation).
- `skillz report`: refresh the status table above.
- `skillz verify`: check only the pinned baseline.

`check` and `report` exit nonzero on verification errors.

### Add and update

Start changes on a review branch. For a new skill, pass the repository and
directory containing `SKILL.md` (matching the frontmatter name).

```sh
git switch -c review/skills
skillz add owner/repo skills/example
# Or update selected skills or every managed skill
skillz update gcloud gh-stack
skillz update --all
```

### Review and stage

Changes apply as an unstaged patch, leaving unchanged skills pinned. Inspect
the diff, stage the skill files and `sources.json` together, then verify the
index:

```sh
git diff
git add skills/gcloud skills/gh-stack sources.json
skillz verify
skillz list
```

Git tree IDs do not authenticate publishers. Review repository and path
changes, instructions, dependencies, permissions and scripts, include printed
commit links in the pull request, and refresh the global installation only
after merge.

## Development and releases

### Test and build

The CLI starts at [src/skillz.ts](src/skillz.ts) with shared modules in
[src/lib/](src/lib/).

```sh
bun install --frozen-lockfile
bun run typecheck
bun test
bun run build
SKILLZ_BINARY="$PWD/dist/skillz" bun test
```

`bun run build` compiles `dist/skillz` with Bun 1.5.0 from a clean, committed
`skills/` and `sources.json`.

### Releases

Release builds set `SKILLZ_VERSION`, verify each pinned upstream tree before
compiling, and run the tests against the binary. Push a tag such as `v1.2.3`
to publish a GitHub Release with Linux x64 and arm64 archives plus
`SHA256SUMS`.

### Workflows

After changing a workflow, update and verify
[.github/workflows/actions.lock](.github/workflows/actions.lock) (use
`--relock` for intentional pin updates) and commit it:

```sh
gh actions-lock
gh actions-lock --verify
```
