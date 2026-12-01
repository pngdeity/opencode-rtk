// view — every rendered figure, decided without a renderer.
//
// The TUI half is an imperative shell: it spawns `rtk`, holds the reading, and
// paints. What a figure says — its scope, its staleness, its width, whether it
// is a ratio at all — is decided here so it can be asserted in a test rather
// than inspected in a terminal.
//
// Pure: no Solid, no node builtins, no I/O.

import { type Day, type Gain, isCoherent, savingsPct } from "./gain";

export type Scope = "session" | "global";

export type Surface = "sidebar" | "footer" | "pane";

export type Reading = {
  scope: Scope;
  at: number;
  gain: Gain;
};

export type ReadResult =
  | { kind: "ok"; reading: Reading }
  | { kind: "failed"; detail: string }
  | { kind: "unavailable"; detail: string };

export type Freshness = { stale: boolean; ageMs: number };

export const FRESH_MS = 60_000;

export function formatTokens(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "?";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function scopeLabel(scope: Scope): string {
  return scope === "session" ? "project" : "all";
}

export function freshness(reading: Reading, now: number): Freshness {
  const ageMs = Math.max(0, now - reading.at);
  return { stale: ageMs > FRESH_MS, ageMs };
}

export function formatAge(ageMs: number): string {
  const s = Math.floor(ageMs / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

// One line, and it shares its slot with the context readout. Variable width, no
// field padding: the footer is not a column, so padding only makes the number
// longer — and every noun in it is a word the neighbour already supplies.
export function footerText(reading: Reading, now: number): string {
  const { stale, ageMs } = freshness(reading, now);
  const scope = scopeLabel(reading.scope);
  const { total } = reading.gain;
  const pct = savingsPct(total);
  if (pct === null) return `rtk ${scope} no rewrites`;
  const tail = stale ? ` stale ${formatAge(ageMs)}` : "";
  return `rtk ${scope} -${formatTokens(total.saved)}${tail}`;
}

// The sidebar's two lines. The absolute figure leads, because that is the one
// in the same currency as the token counts in the block above; the rate is a
// health figure and rides beside it in parentheses. A scope with no rewrites
// says so in words rather than drawing a zero.
export type SidebarLines = { headline: string; body: string };

export function sidebarLines(reading: Reading, now: number): SidebarLines {
  const { stale, ageMs } = freshness(reading, now);
  const label = scopeLabel(reading.scope);
  const tail = stale ? ` · stale ${formatAge(ageMs)}` : "";
  const { total } = reading.gain;
  const pct = savingsPct(total);
  if (pct === null) {
    return { headline: `RTK · ${label}${tail}`, body: "no rewrites yet" };
  }
  return {
    headline: `RTK · ${label}${tail}`,
    body: `${formatTokens(total.saved)} saved (${savingsPct(total)?.toFixed(0)}%) · ${formatTokens(total.commands)} cmds`,
  };
}

// The panel's history table. An unlabelled sparkline is decoration — a reader
// cannot tell a good week from a quiet one — so the days are printed as the
// figures they are: date, commands, what went in and what came out.
export type DayRow = { date: string; commands: string; ratio: string };

export const DAY_ROWS = 7;

export function dayRows(days: Day[], limit = DAY_ROWS): DayRow[] {
  return days
    .slice(-limit)
    .reverse()
    .map((day) => ({
      date: day.date.slice(5),
      commands: formatTokens(day.commands),
      ratio: `${formatTokens(day.input)} → ${formatTokens(day.output)}`,
    }));
}

export type DetailRow = { label: string; value: string };
// The sample is a claim, so its defects are stated where the figures are: a
// bucket whose counts disagree is named, and excluded commands are counted out
// loud rather than folded silently into the totals.
export function detailRows(reading: Reading): DetailRow[] {
  const rows: DetailRow[] = [];
  const total = reading.gain.total;
  const pct = savingsPct(total);
  rows.push({ label: "saved", value: pct === null ? "—" : formatTokens(total.saved) });
  rows.push({ label: "of input", value: pct === null ? "—" : formatTokens(total.input) });
  rows.push({
    label: "measured",
    value: total.commands === 0 ? "—" : `${formatTokens(total.commands)} cmds`,
  });
  if (total.totalMs > 0) {
    const avg = Math.round(total.totalMs / Math.max(1, total.commands));
    rows.push({ label: "rtk cost", value: `${avg} ms/cmd` });
  }
  if (reading.gain.oversizedExcluded > 0) {
    rows.push({
      label: "excluded",
      value: `${formatTokens(reading.gain.oversizedExcluded)} oversized`,
    });
  }
  if (!isCoherent(total)) rows.push({ label: "warning", value: "counts do not reconcile" });
  return rows;
}

export function parseSurfaces(value: unknown): Set<Surface> {
  const wanted = new Set<Surface>();
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  for (const entry of list) {
    if (typeof entry !== "string") continue;
    const name = entry.trim().toLowerCase();
    if (name === "sidebar" || name === "footer" || name === "pane") wanted.add(name);
    else if (name === "all") {
      wanted.add("sidebar");
      wanted.add("footer");
      wanted.add("pane");
    }
  }
  return wanted;
}

export const PANEL_NAME = "rtk.gain";

// Re-exported so a view consumer derives its rate from the same function the
// rows use; two derivations would be two chances to disagree.
export { savingsPct } from "./gain";
