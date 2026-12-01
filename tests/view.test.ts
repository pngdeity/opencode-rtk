import { describe, expect, test } from "bun:test";
import type { Gain, SparkDay } from "../src/gain";
import { EMPTY_GAIN } from "../src/gain";
import {
  DAY_ROWS,
  dayRows,
  detailRows,
  footerText,
  formatAge,
  formatTokens,
  freshness,
  FRESH_MS,
  parseSurfaces,
  type Reading,
  scopeLabel,
  sidebarLines,
} from "../src/view";

function gainOf(total: Partial<Gain["total"]>, daily: SparkDay[] = []): Gain {
  return {
    total: { commands: 0, input: 0, output: 0, saved: 0, totalMs: 0, ...total },
    daily: daily.map((day) => ({ ...day, commands: 1, input: 10, output: 5, totalMs: 0 })),
    oversizedExcluded: 0,
  };
}

function readingOf(gain: Gain, at = 0): Reading {
  return { scope: "session", at, gain };
}

describe("formatTokens", () => {
  test("scales to one decimal above a thousand", () => {
    expect(formatTokens(999)).toBe("999");
    expect(formatTokens(1_500)).toBe("1.5K");
    expect(formatTokens(3_260_162)).toBe("3.3M");
    expect(formatTokens(2_500_000_000)).toBe("2.5B");
  });

  test("a negative or non-finite count is unknown, not zero", () => {
    expect(formatTokens(Number.NaN)).toBe("?");
    expect(formatTokens(-1)).toBe("?");
  });
});

describe("freshness", () => {
  test("an age past the fresh window is stale", () => {
    const reading = readingOf(EMPTY_GAIN, 1_000);
    expect(freshness(reading, 1_000 + FRESH_MS).stale).toBe(false);
    expect(freshness(reading, 1_000 + FRESH_MS + 1).stale).toBe(true);
  });

  test("a clock that moved backwards is zero age, not negative", () => {
    const reading = readingOf(EMPTY_GAIN, 5_000);
    expect(freshness(reading, 1_000).ageMs).toBe(0);
  });

  test("ages read in the largest unit that still says something", () => {
    expect(formatAge(9_000)).toBe("9s");
    expect(formatAge(90_000)).toBe("1m");
    expect(formatAge(7_200_000)).toBe("2h");
    expect(formatAge(172_800_000)).toBe("2d");
  });
});

describe("footerText", () => {
  test("states the scope, the saved count, the rate, and the sample size", () => {
    const text = footerText(
      readingOf(gainOf({ commands: 716, input: 154937, output: 89666, saved: 65271 }), 0),
      0,
    );
    expect(text).toBe("rtk project -65.3K");
  });

  test("over an empty history says so instead of printing 0%", () => {
    expect(footerText(readingOf(EMPTY_GAIN, 0), 0)).toBe("rtk project no rewrites");
  });

  test("is variable width, so a digit boundary reflows nothing", () => {
    const small = footerText(readingOf(gainOf({ commands: 2, input: 900, saved: 300 }), 0), 0);
    expect(small.length).toBeLessThan(40);
    expect(small).not.toContain("saved");
  });

  test("marks a stale reading with its age", () => {
    const text = footerText(
      readingOf(gainOf({ commands: 10, input: 1000, output: 500, saved: 500 }), 0),
      90_000,
    );
    expect(text).toBe("rtk project -500 stale 1m");
  });

  test("names the global scope, never the session's", () => {
    const reading: Reading = { ...readingOf(EMPTY_GAIN), scope: "global" };
    expect(footerText(reading, 0)).toContain("rtk all");
  });
});

describe("sidebarLines", () => {
  test("the absolute figure leads and the rate rides beside it", () => {
    const lines = sidebarLines(
      readingOf(gainOf({ commands: 716, input: 154937, output: 89666, saved: 65271 }), 0),
      0,
    );
    expect(lines).toEqual({ headline: "RTK · project", body: "65.3K saved (42%) · 716 cmds" });
  });

  test("an empty history says so in words rather than drawing a zero", () => {
    const lines = sidebarLines(readingOf(EMPTY_GAIN, 0), 0);
    expect(lines.body).toBe("no rewrites yet");
  });

  test("staleness is stated on the headline, not on a clock that ticks", () => {
    const lines = sidebarLines(
      readingOf(gainOf({ commands: 10, input: 1000, saved: 500 }), 0),
      90_000,
    );
    expect(lines.headline).toBe("RTK · project · stale 1m");
  });
});

describe("dayRows", () => {
  test("the most recent days first, with the figures rather than a shape", () => {
    const rows = dayRows([
      { date: "2026-10-23", commands: 4, input: 1000, output: 400, saved: 600, totalMs: 0 },
      { date: "2026-10-24", commands: 9, input: 2000, output: 1500, saved: 500, totalMs: 0 },
    ]);
    expect(rows).toEqual([
      { date: "10-24", commands: "9", ratio: "2.0K → 1.5K" },
      { date: "10-23", commands: "4", ratio: "1.0K → 400" },
    ]);
  });

  test("keeps the panel to a bounded number of rows", () => {
    const days = Array.from({ length: 30 }, (_, index) => ({
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      commands: 1,
      input: 10,
      output: 5,
      saved: 5,
      totalMs: 0,
    }));
    expect(dayRows(days)).toHaveLength(DAY_ROWS);
  });
});

describe("detailRows", () => {
  test("names the denominator beside the saved figure", () => {
    const rows = detailRows(
      readingOf(gainOf({ commands: 100, input: 1_000_000, output: 400_000, saved: 600_000 })),
    );
    expect(rows).toEqual([
      { label: "saved", value: "600.0K" },
      { label: "of input", value: "1.0M" },
      { label: "measured", value: "100 cmds" },
    ]);
  });

  test("counts excluded commands out loud and flags incoherent counts", () => {
    const gain = gainOf({ commands: 10, input: 100, output: 10, saved: 5 });
    const rows = detailRows(readingOf({ ...gain, oversizedExcluded: 7 }));
    expect(rows).toContainEqual({ label: "excluded", value: "7 oversized" });
    expect(rows).toContainEqual({ label: "warning", value: "counts do not reconcile" });
  });
});

describe("parseSurfaces", () => {
  test("registering nothing is the default", () => {
    expect(parseSurfaces(undefined).size).toBe(0);
    expect(parseSurfaces([]).size).toBe(0);
    expect(parseSurfaces("").size).toBe(0);
  });

  test("accepts a list or a comma string and ignores unknown names", () => {
    expect([...parseSurfaces(["footer"])]).toEqual(["footer"]);
    expect([...parseSurfaces("sidebar, pane")].sort()).toEqual(["pane", "sidebar"]);
    expect(parseSurfaces(["hud", "footer"]).size).toBe(1);
  });

  test("all expands to every surface", () => {
    expect([...parseSurfaces(["all"])].sort()).toEqual(["footer", "pane", "sidebar"]);
  });
});

describe("scopeLabel", () => {
  test("project and all, never an unlabelled figure", () => {
    expect(scopeLabel("session")).toBe("project");
    expect(scopeLabel("global")).toBe("all");
  });
});
