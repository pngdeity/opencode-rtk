> All notable changes to this project are documented here. The format is
> [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project
> adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
>
> Entries are written when a version is released, not while it is being built:
> release notes are for the people reading them later. Group changes under
> `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, and `Security`, and
> write each as a user-visible statement rather than a commit subject.

## [0.1.3] - 2026-11-30

### Added

- TUI half at `./tui`, opt-in per surface: a `prompt.footer.status` one-liner, a
  `sidebar.content` block, and an `rtk.gain` session panel opened from the
  command palette or `/rtk`. Enable with `"surfaces": ["all"]` in the plugin's
  `options`; with no `surfaces` the TUI registers nothing.
- `scopes` option to read this project's rewrites (rtk `-p`, the default) or
  every rewrite on the machine. Each surface labels which scope it shows, and
  reads older than a minute render as stale rather than as current.
- `bunx tsc --noEmit` is now a gate; `tsconfig.json` and the two declaration
  seams (`opencode-tui.d.ts`, `opentui-jsx.d.ts`) typecheck the TUI off the
  running host.

### Changed

- The sidebar block is two lines per scope instead of a totals table plus a
  20-cell bar: `65.3K saved (42%) · 716 cmds`. The bar drew a second gauge at a
  width that did not match the context meter beside it.
- The footer is variable width — `rtk project -65.3K` — instead of a padded
  fixed-width line, so it shares `prompt.footer.status` with the context readout
  without spending characters on nouns.
- The `rtk.gain` panel shows a dated table of the last days (commands and
  input → output) instead of an unlabelled sparkline.

### Removed

- The savings bar, and the width/presentation diagnostic line in the panel.

[0.1.3]: https://github.com/pngdeity/opencode-rtk/compare/v0.1.2...v0.1.3
