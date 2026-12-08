import { describe, it, expect } from "vitest";
import {
  buildAreaTrendData,
  buildHistogramBins,
  buildMatrixHeatmapData,
  buildRadarProfileData,
  buildScatterData,
  buildStackedCompositionData,
  buildTreemapData,
  buildWaterfallBridge,
} from "@/features/analytics/utils/chartTransforms";
import type { SlsRowItem } from "@/features/analytics/utils/slsAggregator";
import type { KecCompItem } from "@/features/analytics/hooks/use-kecamatan-comparison";
import type { SpatialStatisticsSummary } from "@/features/analytics/utils/statisticsAggregator";

const SAMPLE_SLS: SlsRowItem[] = [
  {
    id: "sls-1",
    idslsStr: "35101800010001",
    namaSls: "RT 01 RW 01",
    iddesa: "3510180001",
    namaDesa: "KEBALENAN",
    idkec: "3510180",
    namaKec: "BANYUWANGI",
    totalUsaha: 40,
    totalUsahaDigital: 5,
    totalUsahaPertanian: 2,
    totalRt: 60,
    totalBangunan: 80,
    sudahTerdata: 72,
    belumTerdata: 8,
    progressPct: 90,
  },
  {
    id: "sls-2",
    idslsStr: "35101800010002",
    namaSls: "RT 02 RW 01",
    iddesa: "3510180001",
    namaDesa: "KEBALENAN",
    idkec: "3510180",
    namaKec: "BANYUWANGI",
    totalUsaha: 12,
    totalUsahaDigital: 1,
    totalUsahaPertanian: 0,
    totalRt: 30,
    totalBangunan: 40,
    sudahTerdata: 20,
    belumTerdata: 20,
    progressPct: 50,
  },
  {
    id: "sls-3",
    idslsStr: "35101800020001",
    namaSls: "RT 01 RW 02",
    iddesa: "3510180002",
    namaDesa: "PAKIS",
    idkec: "3510180",
    namaKec: "BANYUWANGI",
    totalUsaha: 20,
    totalUsahaDigital: 4,
    totalUsahaPertanian: 6,
    totalRt: 50,
    totalBangunan: 60,
    sudahTerdata: 45,
    belumTerdata: 15,
    progressPct: 75,
  },
];

const SAMPLE_KEC: KecCompItem[] = [
  {
    idkec: "3510180",
    nmkec: "Banyuwangi",
    usahaBiasa: 100,
    usahaDigital: 10,
    usahaPertanian: 20,
    rumahTangga: 200,
    totalBangunan: 280,
    totalEntitas: 330,
    rasioDigitalPct: 7.7,
  },
];

const SAMPLE_STATS: SpatialStatisticsSummary = {
  totalBangunan: 180,
  totalUsaha: 72,
  totalUsahaDigital: 10,
  totalUsahaPertanian: 8,
  totalRt: 140,
  totalEntitas: 230,
  totalEntitasUsaha: 90,
  sudahKunjung: 137,
  belumKunjung: 43,
  rasioDigital: 11,
  rasioKepadatan: "1.28",
  slsCount: 3,
  progressPct: 76,
};

describe("chartTransforms pure analytics helpers", () => {
  it("builds scatter points & averages from SLS rows when available", () => {
    const res = buildScatterData(SAMPLE_SLS, SAMPLE_KEC);
    expect(res.unitLabel).toBe("SLS");
    expect(res.points).toHaveLength(3);
    expect(res.avgBangunan).toBe(60);
    expect(res.points[0].usaha).toBe(47);
  });

  it("builds 5 progress histogram buckets summing to total SLS", () => {
    const res = buildHistogramBins(SAMPLE_SLS, SAMPLE_KEC, "progress");
    expect(res.bins).toHaveLength(5);
    const totalCount = res.bins.reduce((s, b) => s + b.count, 0);
    expect(totalCount).toBe(3);
    expect(res.median).toBe(75);
  });

  it("builds hierarchical treemap nodes grouped by Desa", () => {
    const nodes = buildTreemapData(SAMPLE_SLS, SAMPLE_KEC);
    expect(nodes.map((n) => n.name)).toEqual(["KEBALENAN", "PAKIS"]);
    expect(nodes[0].children?.length).toBeGreaterThan(0);
  });

  it("builds waterfall bridge handling both positive and negative deltas", () => {
    const steps = buildWaterfallBridge({
      mode: "version-delta",
      prelistTotals: {
        usaha: 100,
        digital: 10,
        pertanian: 30,
        rt: 200,
        total: 340,
      },
      se2026Totals: {
        usaha: 120,
        digital: 25,
        pertanian: 20, // decrease (-10)
        rt: 215,
        total: 380,
      },
      currentStats: SAMPLE_STATS,
    });

    expect(steps[0]).toMatchObject({ name: "Baseline Prelist", endTotal: 340 });
    const pertanianStep = steps.find((s) => s.name === "Δ Pertanian");
    expect(pertanianStep).toMatchObject({
      delta: -10,
      value: 10,
      kind: "decrease",
      endTotal: 365,
    });
    expect(steps[steps.length - 1]).toMatchObject({
      name: "Total SE 2026",
      endTotal: 380,
    });
  });

  it("builds Pareto cumulative share ending at 100%", () => {
    const pareto = buildAreaTrendData({
      mode: "pareto",
      kecItems: SAMPLE_KEC,
      slsRows: SAMPLE_SLS,
    });
    expect(pareto.length).toBe(3);
    expect(pareto[pareto.length - 1].primary).toBe(100);
    expect(pareto[pareto.length - 1].secondary).toBe(100);
  });

  it("builds 5-axis normalized radar profile clamped within 0-100", () => {
    const axes = buildRadarProfileData(SAMPLE_STATS, SAMPLE_KEC);
    expect(axes).toHaveLength(5);
    axes.forEach((ax) => {
      expect(ax.active).toBeGreaterThanOrEqual(0);
      expect(ax.active).toBeLessThanOrEqual(100);
      expect(ax.benchmark).toBeGreaterThanOrEqual(0);
      expect(ax.benchmark).toBeLessThanOrEqual(100);
    });
  });

  it("builds 100% stacked composition rows summing to 100% per Desa", () => {
    const rows = buildStackedCompositionData(SAMPLE_SLS, SAMPLE_KEC);
    expect(rows).toHaveLength(2);
    rows.forEach((r) => {
      const sum = Number(
        (r.usahaPct + r.digitalPct + r.pertanianPct + r.rtPct).toFixed(1),
      );
      expect(sum).toBeCloseTo(100, 1);
    });
  });

  it("builds matrix heatmap rows with 0..1 normalized intensities", () => {
    const matrix = buildMatrixHeatmapData(SAMPLE_SLS, SAMPLE_KEC);
    expect(matrix).toHaveLength(2);
    expect(matrix[0].usahaHeat).toBe(1);
    matrix.forEach((row) => {
      expect(row.digitalHeat).toBeGreaterThanOrEqual(0);
      expect(row.digitalHeat).toBeLessThanOrEqual(1);
    });
  });
});
