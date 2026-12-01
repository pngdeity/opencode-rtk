# @pngdeity/opencode-rtk

Thin OpenCode V2 plugin that delegates `bash` / `shell` tool command rewriting to `rtk rewrite` (`rtk >= 0.51.0`).

## Installation

```bash
opencode plugin add @pngdeity/opencode-rtk
```

Or in `opencode.jsonc`:

```jsonc
{
  "plugins": [
    "@pngdeity/opencode-rtk"
  ]
}
```

## Configuration

Set `RTK_DISABLE=1` in the environment or pass `"options": { "disabled": true, "timeoutMs": 2000 }` in `opencode.jsonc` to configure or disable the plugin.

## TUI surfaces

The package also exposes a TUI half at `./tui`. It reads `rtk gain -f json` and
paints what rtk measured — nothing is estimated, and rtk's own reported rate is
recomputed from the integer counts printed beside it.

Surfaces are opt-in. An options entry with no `surfaces` registers nothing, so
an existing install is unchanged until it asks:

```jsonc
{
  "plugins": [
    {
      "package": "@pngdeity/opencode-rtk",
      "options": {
        "surfaces": ["footer", "sidebar", "pane"],
        "scopes": ["session"]
      }
    }
  ]
}
```

| Key | Values | Default |
| --- | --- | --- |
| `surfaces` | `footer`, `sidebar`, `pane`, `all` | none |
| `scopes` | `session` (rtk `-p`), `global`, `all` | `session` |

- **`footer`** — one variable-width line in `prompt.footer.status`, sharing the
  slot with the context readout: `rtk project -65.3K`, plus ` stale 1m` when the
  reading is old. No nouns the neighbour already supplies, and no field padding,
  which is what makes it short enough not to crowd that line.
- **`sidebar`** — a `sidebar.content` block in two lines per scope: the label,
  then `65.3K saved (42%) · 716 cmds`. There is no savings bar: a ratio is not a
  capacity tank, and a second gauge at another width beside the context meter
  read as competing with it.
- **`pane`** — a `session.panel` contribution named `rtk.gain`, opened from the
  command palette or `/rtk`. The pane carries the detail the sidebar drops: the
  scopes side by side with input, output and rtk's own time cost, rtk's count of
  excluded oversized commands, and a dated table of the last days — commands and
  input → output, which is the shape a sparkline cannot state.

`session` reads the project's rewrites and is labelled `project`; `global` reads
every rewrite on the machine and is labelled `all`. They are never summed into
one row. A reading older than a minute renders as stale with its age rather than
as current, and a missing or failing `rtk` renders that failure rather than a
zero.

Nothing here reports context occupancy or money: "saved" is rtk's filter
savings, which is the only thing `rtk gain` measures.

Sibling modules (`src/gain.ts`, `src/view.ts`, `src/theme.ts`) are pure and
`src/read.ts` is the only one that spawns a process. Only `tui.tsx` may import a
bare specifier; the siblings import only each other so they stay unit-testable
without a TUI runtime.

## Installation on a machine that pins a resolver

A resolver that is a single `.ts` file cannot carry a TUI half — OpenCode loads a
fixed set of module names from a plugin directory. Use a directory with both
entrypoints, as the discovery layout in the docs shows:

```text
plugins/rtk/index.ts    export { default } from "@pngdeity/opencode-rtk";
plugins/rtk/tui.tsx     export { default } from "@pngdeity/opencode-rtk/tui";
```

Pass options from `cli.json`, which is where the CLI reads a plugin's own
configuration:

```jsonc
{
  "plugins": [
    { "package": "./plugins/rtk", "options": { "surfaces": ["footer"] } }
  ]
}
```

The `tui.tsx` beside the resolver carries no options of its own, so the object
form above is what delivers `surfaces` to the TUI half; a bare string entry
registers no surfaces.

## Local development loop (no live reload)

Editing this repository does **not** change what a running OpenCode server loads,
provided the installation pins the plugin as a packed tarball rather than a path.
Keep development in this repo and run the tests here:

```bash
bun test
```

Apply a change when you choose to, not when a file is saved:

```bash
bun pm pack --destination ~/.local/share/opencode/packs
cd ~/.config/opencode
bun add --no-progress --linker=hoisted \
  "file:$HOME/.local/share/opencode/packs/<the tarball pack printed>.tgz"
opencode service restart
```

Three rules that make this work:

- **`--linker=hoisted` is required.** The `isolated` layout nests the package
  under `node_modules/.bun/`, where a bare specifier imported from a plugin
  resolver does not resolve.
- **Re-packing over an existing tarball name needs `bun install --force`**;
  without it bun reports "no changes" and keeps the previously installed copy.
- **The tarball is a dependency record, so it lives outside `/tmp`.** It is what
  the host's `bun.lock` names; a cleanup or reboot that removes it makes the next
  `bun install` fail and the plugin silently stop loading. Use
  `~/.local/share/opencode/packs/`.

A `file:` dependency on the repository **directory** instead of a tarball
resolves through a symlink, which makes this repo the loaded code and every save
live watcher traffic — the interruption this loop exists to avoid.

Installing from a registry with `opencode plugin add <package>` or a `plugins`
array entry is the same model with the registry in place: the loaded copy is
immutable, application is an explicit version bump, and a new version needs a
restart.

## Publishing

Releases reach npm only from CI, by dispatching `.github/workflows/publish.yml`
from `main`. The run passes biome and the tests, waits at the `npm-publish`
environment for a reviewer to approve the deployment, and then publishes
through OIDC trusted publishing (`id-token: write`, no `NPM_TOKEN` secret).
Attestation is generated automatically; the workflow passes no provenance flag.

The full procedure — dispatch and approve commands, verifying the registry
rather than the run list, the one-time bootstrap for a new package name, and the
mistakes already made here — is in [`docs/publishing.md`](docs/publishing.md).

**Tags are not the trigger.** A tag ruleset named `release-gating` blocks tag
creation, update, and deletion for everyone with no bypass actor, so tagging
would require granting a bypass to the very action the ruleset forbids. `main`
also refuses force-pushes and deletion. Both exist because anyone with
repository write access can otherwise trigger a publish.

**A release does not update any installation.** The package is pinned by version
wherever it is consumed, so bump the pin and re-install after publishing.

## Development

There is no build step: the package ships TypeScript and `bun` transpiles it.
`bun run prepack` runs the tests, so a packed tarball is always tested.

```bash
bun install
bun test
bunx biome check .
bunx tsc --noEmit
python3 scripts/audit.py
```

CI runs biome and the tests on every push to `main` and on every pull request.
