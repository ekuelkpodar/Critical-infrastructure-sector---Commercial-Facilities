import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { formatCompact, formatPeriod, formatValue, suppressionLabel } from "../../../../packages/ui/src/format";
import { classBreaks, classIndex } from "../../../../packages/visualizations/src/ChoroplethMap";
import { inkOn } from "../../../../packages/visualizations/src/options";
import { toCsv } from "../../../../packages/visualizations/src/theme";
import { EXTRA_LINKS, NAV, findModule } from "../lib/nav";
import { classOf, mapBreaks } from "../components/intelligence/AtlasMap";
import { monthRange } from "../components/intelligence/shared";

describe("formatValue", () => {
  it("renders missing values as a dash, never as zero", () => {
    expect(formatValue(null)).toBe("—");
    expect(formatValue(undefined, "USD")).toBe("—");
    expect(formatValue(0)).toBe("0");
  });
  it("formats currency, percentages and large counts", () => {
    expect(formatValue(901_000_000_000, "USD")).toBe("$901 billion");
    expect(formatValue(10.2, "percent")).toBe("+10.2%");
    expect(formatValue(-1.7, "percent")).toBe("-1.7%");
    expect(formatValue(14961, "establishments")).toBe("14,961");
    expect(formatCompact(423_600_000)).toBe("423.6 million");
  });
  it("keeps each observation's own reporting period readable", () => {
    expect(formatPeriod("2026-10")).toBe("Oct 2026");
    expect(formatPeriod("2017/2022", "interval")).toBe("2017 to 2022");
    expect(formatPeriod("2023")).toBe("2023");
  });
  it("explains why a value is missing", () => {
    expect(suppressionLabel("suppressed_by_source")).toMatch(/source/i);
    expect(suppressionLabel("suppressed_by_platform")).toMatch(/small cell/i);
    expect(suppressionLabel("none")).toBe("");
  });
});

describe("choropleth classes", () => {
  it("builds increasing quantile breaks and ignores non-finite values", () => {
    const b = classBreaks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, NaN, Infinity], false);
    expect(b.length).toBeGreaterThan(0);
    expect([...b].sort((x, y) => x - y)).toEqual(b);
    expect(new Set(b).size).toBe(b.length);
    expect(classIndex(1, b)).toBe(0);
    expect(classIndex(10, b)).toBe(b.length);
  });
  it("collapses duplicate breaks when most values are equal", () => {
    expect(classBreaks([0, 0, 0, 0, 0, 0, 0, 5], false).length).toBeLessThanOrEqual(1);
    expect(classBreaks([], false)).toEqual([]);
  });
  it("uses breaks symmetric around zero for change maps", () => {
    const b = classBreaks([-30, -12, -4, -1, 0, 2, 5, 9, 14, 40], true);
    expect(b).toHaveLength(4);
    expect(b[0]).toBe(-b[3]);
    expect(b[1]).toBe(-b[2]);
    expect(classIndex(0, b)).toBe(2);
  });
});

describe("atlas map classes", () => {
  it("centres location-quotient classes on 1.0", () => {
    const b = mapBreaks([0.6, 0.8, 0.9, 0.95, 1, 1.02, 1.1, 1.3, 1.6], { kind: "diverging", midpoint: 1 });
    expect(b).toHaveLength(4);
    expect(b[0] + b[3]).toBeCloseTo(2, 5);
    expect(b[1] + b[2]).toBeCloseTo(2, 5);
    expect(classOf(1, b)).toBe(2);
  });
  it("keeps sequential breaks increasing and handles no data", () => {
    const b = mapBreaks([5, 1, 9, 3, 7, 2, 8], { kind: "sequential" });
    expect([...b].sort((x, y) => x - y)).toEqual(b);
    expect(mapBreaks([], { kind: "sequential" })).toEqual([]);
  });
  it("lists every month so unpublished months stay gaps", () => {
    expect(monthRange("2025-11", "2026-02")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});

describe("chart helpers", () => {
  it("chooses readable ink for light and dark fills", () => {
    expect(inkOn("#f2a600")).toBe("#0b1a30");
    expect(inkOn("#0e3d7e")).toBe("#ffffff");
  });
  it("escapes CSV cells and leaves missing values empty", () => {
    expect(toCsv(["a", "b"], [["x,y", null], ['say "hi"', 0]])).toBe('a,b\n"x,y",\n"say ""hi""",0');
  });
});

describe("navigation", () => {
  const modules = NAV.flatMap((g) => g.modules);
  it("has nine groups and forty-eight modules with unique routes", () => {
    expect(NAV).toHaveLength(9);
    expect(modules).toHaveLength(48);
    expect(new Set(modules.map((m) => m.href)).size).toBe(48);
  });
  it("links only to routes that exist (no dead navigation)", () => {
    const app = fileURLToPath(new URL("../app", import.meta.url));
    const routed = (href: string) => {
      if (existsSync(`${app}${href}/page.tsx`)) return true;
      const parent = href.slice(0, href.lastIndexOf("/"));            // e.g. /subsectors/lodging -> /subsectors/[slug]
      return ["[slug]", "[code]"].some((d) => existsSync(`${app}${parent}/${d}/page.tsx`));
    };
    for (const m of [...modules, ...EXTRA_LINKS]) expect(routed(m.href), m.href).toBe(true);
  });
  it("resolves detail pages to their module", () => {
    expect(findModule("/facilities/full-service-hotel")?.module.href).toBe("/facilities");
    expect(findModule("/subsectors/lodging")?.module.href).toBe("/subsectors/lodging");
    expect(findModule("/industries/721110")?.module.href).toBe("/industries");
    expect(findModule("/cyber-defense/network-segmentation")?.module.href).toBe("/cyber-defense");
    expect(findModule("/nope")).toBeNull();
  });
});
