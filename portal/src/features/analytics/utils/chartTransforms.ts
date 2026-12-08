import type { SlsRowItem } from "@/features/analytics/utils/slsAggregator";
import type { SpatialStatisticsSummary } from "@/features/analytics/utils/statisticsAggregator";
import type { KecCompItem } from "@/features/analytics/hooks/use-kecamatan-comparison";

export interface ScatterMetricPoint {
  id: string;
  name: string;
  subLabel: string;
  bangunan: number;
  usaha: number;
  usahaBiasa: number;
  digital: number;
  pertanian: number;
  kk: number;
  progressPct: number;
}

export interface ScatterSeriesResult {
  points: ScatterMetricPoint[];
  unitLabel: "SLS" | "Kecamatan";
  avgBangunan: number;
  avgUsaha: number;
  avgDigital: number;
  avgRt: number;
}

export type HistogramMetric = "progress" | "usaha" | "bangunan";

export interface HistogramBin {
  range: string;
  count: number;
  pct: number;
}

export interface HistogramResult {
  bins: HistogramBin[];
  mean: number;
  median: number;
  totalUnits: number;
}

export interface TreemapNode {
  name: string;
  size?: number;
  fill?: string;
  children?: TreemapNode[];
  [key: string]: unknown;
}

export interface EntityTotalsSnapshot {
  usaha: number;
  digital: number;
  pertanian: number;
  rt: number;
  total: number;
}

export interface WaterfallStep {
  name: string;
  base: number;
  value: number;
  delta: number;
  endTotal: number;
  kind: "baseline" | "increase" | "decrease" | "total";
}

export interface AreaTrendPoint {
  name: string;
  primary: number;
  secondary: number;
  secondaryLabel: string;
  primaryLabel: string;
}

export interface RadarAxisPoint {
  axis: string;
  active: number;
  benchmark: number;
  activeRaw: string;
  benchmarkRaw: string;
}

const TREEMAP_PALETTE = [
  "#3b82f6",
  "#2563eb",
  "#1d4ed8",
  "#0ea5e9",
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#64748b",
] as const;

/**
 * Membangun titik korelasi Scatter Plot (per SLS jika wilayah terpilih, atau per Kecamatan).
 */
export function buildScatterData(
  slsRows: SlsRowItem[],
  kecItems: KecCompItem[],
): ScatterSeriesResult {
  const useSls = slsRows.length > 0;
  const points: ScatterMetricPoint[] = useSls
    ? slsRows.map((row) => ({
        id: row.id,
        name: row.namaSls,
        subLabel: row.namaDesa || row.namaKec,
        bangunan: row.totalBangunan,
        usaha: row.totalUsaha + row.totalUsahaDigital + row.totalUsahaPertanian,
        usahaBiasa: row.totalUsaha,
        digital: row.totalUsahaDigital,
        pertanian: row.totalUsahaPertanian,
        kk: row.totalRt,
        progressPct: row.progressPct,
      }))
    : kecItems.map((k) => ({
        id: k.idkec,
        name: k.nmkec,
        subLabel: `Kec. ${k.idkec}`,
        bangunan: k.totalBangunan,
        usaha: k.usahaBiasa + k.usahaDigital + k.usahaPertanian,
        usahaBiasa: k.usahaBiasa,
        digital: k.usahaDigital,
        pertanian: k.usahaPertanian,
        kk: k.rumahTangga,
        progressPct: 0,
      }));

  const n = points.length || 1;
  const sum = points.reduce(
    (acc, p) => {
      acc.bangunan += p.bangunan;
      acc.usaha += p.usaha;
      acc.digital += p.digital;
      acc.kk += p.kk;
      return acc;
    },
    { bangunan: 0, usaha: 0, digital: 0, kk: 0 },
  );

  return {
    points,
    unitLabel: useSls ? "SLS" : "Kecamatan",
    avgBangunan: Math.round(sum.bangunan / n),
    avgUsaha: Math.round(sum.usaha / n),
    avgDigital: Math.round(sum.digital / n),
    avgRt: Math.round(sum.kk / n),
  };
}

/**
 * Membangun distribusi frekuensi (Histogram) antar SLS atau Kecamatan.
 */
export function buildHistogramBins(
  slsRows: SlsRowItem[],
  kecItems: KecCompItem[],
  metric: HistogramMetric,
): HistogramResult {
  const values: number[] =
    slsRows.length > 0
      ? slsRows.map((r) => {
          if (metric === "progress") return r.progressPct;
          if (metric === "bangunan") return r.totalBangunan;
          return r.totalUsaha + r.totalUsahaDigital + r.totalUsahaPertanian;
        })
      : kecItems.map((k) => {
          if (metric === "progress") return k.rasioDigitalPct;
          if (metric === "bangunan") return k.totalBangunan;
          return k.usahaBiasa + k.usahaDigital + k.usahaPertanian;
        });

  if (values.length === 0) {
    return { bins: [], mean: 0, median: 0, totalUnits: 0 };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const totalUnits = sorted.length;
  const mean = Math.round(sorted.reduce((a, b) => a + b, 0) / totalUnits);
  const mid = Math.floor(totalUnits / 2);
  const median =
    totalUnits % 2 === 0
      ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
      : sorted[mid];

  if (metric === "progress") {
    const intervals = [
      { label: "0–20%", min: 0, max: 20 },
      { label: "21–40%", min: 21, max: 40 },
      { label: "41–60%", min: 41, max: 60 },
      { label: "61–80%", min: 61, max: 80 },
      { label: "81–100%", min: 81, max: 100 },
    ];
    const bins: HistogramBin[] = intervals.map((iv) => {
      const count = sorted.filter((v) => v >= iv.min && v <= iv.max).length;
      return {
        range: iv.label,
        count,
        pct: Math.round((count / totalUnits) * 100),
      };
    });
    return { bins, mean, median, totalUnits };
  }

  const maxVal = Math.max(1, sorted[sorted.length - 1]);
  const bucketCount = 6;
  const step = Math.max(1, Math.ceil((maxVal + 1) / bucketCount));

  const bins: HistogramBin[] = Array.from({ length: bucketCount }, (_, i) => {
    const min = i * step;
    const max = i === bucketCount - 1 ? maxVal : (i + 1) * step - 1;
    const count = sorted.filter((v) =>
      i === bucketCount - 1 ? v >= min && v <= max : v >= min && v <= max,
    ).length;
    return {
      range: min === max ? `${min}` : `${min}–${max}`,
      count,
      pct: Math.round((count / totalUnits) * 100),
    };
  }).filter((b, i, arr) => b.count > 0 || i < arr.length - 1);

  return { bins, mean, median, totalUnits };
}

/**
 * Membangun struktur pohon hierarkis untuk Treemap (Top Desa atau Top Kecamatan).
 */
export function buildTreemapData(
  slsRows: SlsRowItem[],
  kecItems: KecCompItem[],
): TreemapNode[] {
  if (slsRows.length > 0) {
    const byDesa = new Map<
      string,
      { usaha: number; digital: number; pertanian: number; rt: number; total: number }
    >();

    slsRows.forEach((r) => {
      const key = r.namaDesa || r.namaKec || "Wilayah";
      const prev = byDesa.get(key) || {
        usaha: 0,
        digital: 0,
        pertanian: 0,
        rt: 0,
        total: 0,
      };
      prev.usaha += r.totalUsaha;
      prev.digital += r.totalUsahaDigital;
      prev.pertanian += r.totalUsahaPertanian;
      prev.rt += r.totalRt;
      prev.total +=
        r.totalUsaha + r.totalUsahaDigital + r.totalUsahaPertanian + r.totalRt;
      byDesa.set(key, prev);
    });

    const sorted = Array.from(byDesa.entries())
      .filter(([, v]) => v.total > 0)
      .sort((a, b) => b[1].total - a[1].total);

    const top = sorted.slice(0, 8);
    const rest = sorted.slice(8);

    const nodes: TreemapNode[] = top.map(([name, val], idx) => ({
      name,
      fill: TREEMAP_PALETTE[idx % TREEMAP_PALETTE.length],
      children: [
        { name: `${name} · Usaha`, size: val.usaha, fill: "#f59e0b" },
        { name: `${name} · Digital`, size: val.digital, fill: "#ec4899" },
        { name: `${name} · Pertanian`, size: val.pertanian, fill: "#10b981" },
        { name: `${name} · KK`, size: val.rt, fill: "#3b82f6" },
      ].filter((c) => (c.size ?? 0) > 0),
    }));

    if (rest.length > 0) {
      const restTotal = rest.reduce((s, [, v]) => s + v.total, 0);
      if (restTotal > 0) {
        nodes.push({
          name: `${rest.length} Desa Lainnya`,
          size: restTotal,
          fill: "#64748b",
        });
      }
    }

    return nodes;
  }

  return [...kecItems]
    .filter((k) => k.totalEntitas > 0)
    .sort((a, b) => b.totalEntitas - a.totalEntitas)
    .slice(0, 10)
    .map((k, idx) => ({
      name: k.nmkec,
      fill: TREEMAP_PALETTE[idx % TREEMAP_PALETTE.length],
      children: [
        { name: `${k.nmkec} · Usaha`, size: k.usahaBiasa, fill: "#f59e0b" },
        { name: `${k.nmkec} · Digital`, size: k.usahaDigital, fill: "#ec4899" },
        {
          name: `${k.nmkec} · Pertanian`,
          size: k.usahaPertanian,
          fill: "#10b981",
        },
        { name: `${k.nmkec} · KK`, size: k.rumahTangga, fill: "#3b82f6" },
      ].filter((c) => (c.size ?? 0) > 0),
    }));
}

/**
 * Membangun Waterfall Chart: perubahan Prelist -> SE 2026 atau dekomposisi komponen entitas.
 */
export function buildWaterfallBridge(params: {
  mode: "version-delta" | "entity-breakdown";
  prelistTotals?: EntityTotalsSnapshot | null;
  se2026Totals?: EntityTotalsSnapshot | null;
  currentStats: SpatialStatisticsSummary;
}): WaterfallStep[] {
  const { mode, prelistTotals, se2026Totals, currentStats } = params;

  if (mode === "version-delta" && prelistTotals && se2026Totals) {
    const diffs = [
      { name: "Δ Usaha Biasa", delta: se2026Totals.usaha - prelistTotals.usaha },
      { name: "Δ Digital", delta: se2026Totals.digital - prelistTotals.digital },
      {
        name: "Δ Pertanian",
        delta: se2026Totals.pertanian - prelistTotals.pertanian,
      },
      { name: "Δ Keluarga (KK)", delta: se2026Totals.rt - prelistTotals.rt },
    ];

    const steps: WaterfallStep[] = [
      {
        name: "Baseline Prelist",
        base: 0,
        value: prelistTotals.total,
        delta: prelistTotals.total,
        endTotal: prelistTotals.total,
        kind: "baseline",
      },
    ];

    let running = prelistTotals.total;
    diffs.forEach((d) => {
      const next = running + d.delta;
      const base = d.delta >= 0 ? running : next;
      steps.push({
        name: d.name,
        base: Math.max(0, base),
        value: Math.abs(d.delta),
        delta: d.delta,
        endTotal: next,
        kind: d.delta >= 0 ? "increase" : "decrease",
      });
      running = next;
    });

    steps.push({
      name: "Total SE 2026",
      base: 0,
      value: se2026Totals.total,
      delta: se2026Totals.total - prelistTotals.total,
      endTotal: se2026Totals.total,
      kind: "total",
    });

    return steps;
  }

  // Dekomposisi entitas wilayah terpilih
  const parts = [
    { name: "Usaha Biasa", val: currentStats.totalUsaha },
    { name: "Usaha Digital", val: currentStats.totalUsahaDigital },
    { name: "Usaha Pertanian", val: currentStats.totalUsahaPertanian },
    { name: "Keluarga (KK)", val: currentStats.totalRt },
  ];

  const steps: WaterfallStep[] = [];
  let running = 0;
  parts.forEach((p) => {
    steps.push({
      name: p.name,
      base: running,
      value: p.val,
      delta: p.val,
      endTotal: running + p.val,
      kind: "increase",
    });
    running += p.val;
  });

  steps.push({
    name: "Total Entitas",
    base: 0,
    value: running,
    delta: running,
    endTotal: running,
    kind: "total",
  });

  return steps;
}

/**
 * Membangun data Area Chart: perbandingan lintas wilayah (Prelist vs SE 2026) atau kurva konsentrasi Pareto.
 */
export function buildAreaTrendData(params: {
  mode: "version-compare" | "pareto";
  kecItems: KecCompItem[];
  slsRows: SlsRowItem[];
  prelistByKec?: Record<string, number>;
}): AreaTrendPoint[] {
  const { mode, kecItems, slsRows, prelistByKec } = params;

  if (mode === "pareto") {
    const sourceUnits =
      slsRows.length > 0
        ? slsRows.map((s) => ({
            name: s.namaSls,
            usaha: s.totalUsaha + s.totalUsahaDigital + s.totalUsahaPertanian,
          }))
        : kecItems.map((k) => ({
            name: k.nmkec,
            usaha: k.usahaBiasa + k.usahaDigital + k.usahaPertanian,
          }));

    const sorted = [...sourceUnits].sort((a, b) => b.usaha - a.usaha);
    const totalUsaha = sorted.reduce((acc, item) => acc + item.usaha, 0);
    if (sorted.length === 0 || totalUsaha === 0) return [];

    // Sample maksimal 20 titik merata agar Area Chart terbaca bersih
    const sampleStep = Math.max(1, Math.floor(sorted.length / 20));
    let runningUsaha = 0;
    const points: AreaTrendPoint[] = [];

    sorted.forEach((item, idx) => {
      runningUsaha += item.usaha;
      const isSample = idx % sampleStep === 0 || idx === sorted.length - 1;
      if (isSample) {
        const rankPct = Math.round(((idx + 1) / sorted.length) * 100);
        const sharePct = Math.round((runningUsaha / totalUsaha) * 100);
        points.push({
          name: `${rankPct}%`,
          primary: sharePct,
          secondary: rankPct,
          primaryLabel: "Kumulatif Usaha (%)",
          secondaryLabel: "Garis Merata (%)",
        });
      }
    });

    return points;
  }

  // Mode perbandingan antar wilayah terurut
  if (slsRows.length > 0) {
    return [...slsRows]
      .sort(
        (a, b) =>
          b.totalUsaha +
          b.totalUsahaDigital +
          b.totalUsahaPertanian -
          (a.totalUsaha + a.totalUsahaDigital + a.totalUsahaPertanian),
      )
      .slice(0, 14)
      .map((s) => ({
        name: s.namaSls.length > 16 ? `${s.namaSls.slice(0, 14)}…` : s.namaSls,
        primary: s.totalUsaha + s.totalUsahaDigital + s.totalUsahaPertanian,
        secondary: s.totalBangunan,
        primaryLabel: "Total Usaha",
        secondaryLabel: "Bangunan Fisik",
      }));
  }

  return [...kecItems]
    .sort((a, b) => b.totalEntitas - a.totalEntitas)
    .slice(0, 15)
    .map((k) => ({
      name: k.nmkec,
      primary: k.totalEntitas,
      secondary: prelistByKec?.[k.idkec] ?? k.totalBangunan,
      primaryLabel: "SE 2026 Entitas",
      secondaryLabel: prelistByKec ? "Baseline Prelist" : "Bangunan",
    }));
}

/**
 * Membangun profil 5 sumbu ternormalisasi (0-100) untuk Radar Chart (+1).
 */
export function buildRadarProfileData(
  currentStats: SpatialStatisticsSummary,
  kecItems: KecCompItem[],
): RadarAxisPoint[] {
  const n = Math.max(1, kecItems.length);
  const avg = kecItems.reduce(
    (acc, k) => {
      acc.usaha += k.usahaBiasa;
      acc.digital += k.usahaDigital;
      acc.pertanian += k.usahaPertanian;
      acc.rt += k.rumahTangga;
      acc.digitalPct += k.rasioDigitalPct;
      return acc;
    },
    { usaha: 0, digital: 0, pertanian: 0, rt: 0, digitalPct: 0 },
  );

  const avgUsaha = Math.round(avg.usaha / n);
  const avgDigital = Math.round(avg.digital / n);
  const avgPertanian = Math.round(avg.pertanian / n);
  const avgRt = Math.round(avg.rt / n);

  const normalizePair = (a: number, b: number) => {
    const ceiling = Math.max(1, a, b);
    return {
      aNorm: Math.min(100, Math.round((a / ceiling) * 100)),
      bNorm: Math.min(100, Math.round((b / ceiling) * 100)),
    };
  };

  const pUsaha = normalizePair(currentStats.totalUsaha, avgUsaha);
  const pDigital = normalizePair(
    currentStats.totalUsahaDigital,
    avgDigital,
  );
  const pTani = normalizePair(currentStats.totalUsahaPertanian, avgPertanian);
  const pRt = normalizePair(currentStats.totalRt, avgRt);
  const avgProgress = 85; // acuan target operasional minimal 85%

  return [
    {
      axis: "Usaha Biasa",
      active: pUsaha.aNorm,
      benchmark: pUsaha.bNorm,
      activeRaw: currentStats.totalUsaha.toLocaleString(),
      benchmarkRaw: avgUsaha.toLocaleString(),
    },
    {
      axis: "Usaha Digital",
      active: pDigital.aNorm,
      benchmark: pDigital.bNorm,
      activeRaw: currentStats.totalUsahaDigital.toLocaleString(),
      benchmarkRaw: avgDigital.toLocaleString(),
    },
    {
      axis: "Pertanian",
      active: pTani.aNorm,
      benchmark: pTani.bNorm,
      activeRaw: currentStats.totalUsahaPertanian.toLocaleString(),
      benchmarkRaw: avgPertanian.toLocaleString(),
    },
    {
      axis: "Keluarga (KK)",
      active: pRt.aNorm,
      benchmark: pRt.bNorm,
      activeRaw: currentStats.totalRt.toLocaleString(),
      benchmarkRaw: avgRt.toLocaleString(),
    },
    {
      axis: "Progress (%)",
      active: Math.min(100, currentStats.progressPct),
      benchmark: avgProgress,
      activeRaw: `${currentStats.progressPct}%`,
      benchmarkRaw: `${avgProgress}%`,
    },
  ];
}

export interface StackedCompositionRow {
  name: string;
  usahaPct: number;
  digitalPct: number;
  pertanianPct: number;
  rtPct: number;
  usahaRaw: number;
  digitalRaw: number;
  pertanianRaw: number;
  rtRaw: number;
  total: number;
}

export interface MatrixHeatmapRow {
  name: string;
  usaha: number;
  digital: number;
  pertanian: number;
  rt: number;
  digitalPct: number;
  usahaHeat: number;
  digitalHeat: number;
  pertanianHeat: number;
  rtHeat: number;
  digitalPctHeat: number;
}

interface AggregatedUnitMetric {
  name: string;
  usaha: number;
  digital: number;
  pertanian: number;
  rt: number;
  total: number;
  digitalPct: number;
}

function aggregateByDesaOrKec(
  slsRows: SlsRowItem[],
  kecItems: KecCompItem[],
): AggregatedUnitMetric[] {
  if (slsRows.length > 0) {
    const byDesa = new Map<
      string,
      { usaha: number; digital: number; pertanian: number; rt: number }
    >();
    slsRows.forEach((r) => {
      const key = r.namaDesa || r.namaKec || "Wilayah";
      const prev = byDesa.get(key) || {
        usaha: 0,
        digital: 0,
        pertanian: 0,
        rt: 0,
      };
      prev.usaha += r.totalUsaha;
      prev.digital += r.totalUsahaDigital;
      prev.pertanian += r.totalUsahaPertanian;
      prev.rt += r.totalRt;
      byDesa.set(key, prev);
    });

    return Array.from(byDesa.entries())
      .map(([name, v]) => {
        const total = v.usaha + v.digital + v.pertanian + v.rt;
        const totalUsahaAll = v.usaha + v.digital + v.pertanian;
        return {
          name,
          ...v,
          total,
          digitalPct:
            totalUsahaAll > 0
              ? Number(((v.digital / totalUsahaAll) * 100).toFixed(1))
              : 0,
        };
      })
      .filter((u) => u.total > 0)
      .sort((a, b) => b.total - a.total);
  }

  return [...kecItems]
    .filter((k) => k.totalEntitas > 0)
    .sort((a, b) => b.totalEntitas - a.totalEntitas)
    .map((k) => ({
      name: k.nmkec,
      usaha: k.usahaBiasa,
      digital: k.usahaDigital,
      pertanian: k.usahaPertanian,
      rt: k.rumahTangga,
      total: k.totalEntitas,
      digitalPct: k.rasioDigitalPct,
    }));
}

/**
 * Membangun komposisi relatif 100% Stacked Bar antar Desa atau Kecamatan.
 */
export function buildStackedCompositionData(
  slsRows: SlsRowItem[],
  kecItems: KecCompItem[],
): StackedCompositionRow[] {
  return aggregateByDesaOrKec(slsRows, kecItems)
    .slice(0, 12)
    .map((u) => {
      const usahaPct = Number(((u.usaha / u.total) * 100).toFixed(1));
      const digitalPct = Number(((u.digital / u.total) * 100).toFixed(1));
      const pertanianPct = Number(((u.pertanian / u.total) * 100).toFixed(1));
      const rtPct = Number(
        Math.max(0, 100 - usahaPct - digitalPct - pertanianPct).toFixed(1),
      );
      return {
        name: u.name,
        usahaPct,
        digitalPct,
        pertanianPct,
        rtPct,
        usahaRaw: u.usaha,
        digitalRaw: u.digital,
        pertanianRaw: u.pertanian,
        rtRaw: u.rt,
        total: u.total,
      };
    });
}

/**
 * Membangun tabel Matrix Heatmap (Wilayah x Indikator) dengan intensitas warna ternormalisasi (0..1).
 */
export function buildMatrixHeatmapData(
  slsRows: SlsRowItem[],
  kecItems: KecCompItem[],
): MatrixHeatmapRow[] {
  const units = aggregateByDesaOrKec(slsRows, kecItems).slice(0, 15);
  if (units.length === 0) return [];

  const maxUsaha = Math.max(1, ...units.map((u) => u.usaha));
  const maxDigital = Math.max(1, ...units.map((u) => u.digital));
  const maxPertanian = Math.max(1, ...units.map((u) => u.pertanian));
  const maxRt = Math.max(1, ...units.map((u) => u.rt));
  const maxDigitalPct = Math.max(1, ...units.map((u) => u.digitalPct));

  return units.map((u) => ({
    name: u.name,
    usaha: u.usaha,
    digital: u.digital,
    pertanian: u.pertanian,
    rt: u.rt,
    digitalPct: u.digitalPct,
    usahaHeat: u.usaha / maxUsaha,
    digitalHeat: u.digital / maxDigital,
    pertanianHeat: u.pertanian / maxPertanian,
    rtHeat: u.rt / maxRt,
    digitalPctHeat: u.digitalPct / maxDigitalPct,
  }));
}
