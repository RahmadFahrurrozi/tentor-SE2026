import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AreaChart as AreaIcon } from "lucide-react";
import {
  buildAreaTrendData,
  type AreaTrendPoint,
} from "../../utils/chartTransforms";
import type { SlsRowItem } from "@/features/analytics/utils/slsAggregator";
import type { KecCompItem } from "@/features/analytics/hooks/use-kecamatan-comparison";

interface AreaTrendChartProps {
  kecamatanData: KecCompItem[];
  slsRows: SlsRowItem[];
  prelistByKec?: Record<string, number>;
}

export function AreaTrendChart({
  kecamatanData,
  slsRows,
  prelistByKec,
}: AreaTrendChartProps) {
  const [mode, setMode] = useState<"version-compare" | "pareto">(
    "version-compare",
  );

  const data = useMemo(
    () =>
      buildAreaTrendData({
        mode,
        kecItems: kecamatanData,
        slsRows,
        prelistByKec,
      }),
    [mode, kecamatanData, slsRows, prelistByKec],
  );

  const primaryLabel = data[0]?.primaryLabel ?? "Nilai Utama";
  const secondaryLabel = data[0]?.secondaryLabel ?? "Pembanding";

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b">
        <div>
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <AreaIcon className="w-3.5 h-3.5 text-primary shrink-0" />
            Area Chart (Tren &amp; Konsentrasi)
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {mode === "pareto"
              ? "Kurva kumulatif konsentrasi usaha antar unit wilayah"
              : slsRows.length > 0
                ? "Profil beban usaha vs bangunan pada SLS terpadat"
                : "Perbandingan tren volume SE 2026 vs Baseline Prelist"}
          </p>
        </div>

        <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => setMode("version-compare")}
            className={`rounded px-2 py-1 font-medium transition-colors ${
              mode === "version-compare"
                ? "bg-background text-foreground shadow-sm border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Komparasi Area
          </button>
          <button
            type="button"
            onClick={() => setMode("pareto")}
            className={`rounded px-2 py-1 font-medium transition-colors ${
              mode === "pareto"
                ? "bg-background text-foreground shadow-sm border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Kurva Pareto
          </button>
        </div>
      </div>

      <div className="h-64 w-full p-3">
        {data.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            Belum ada data tren area.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 14, bottom: 8, left: 0 }}
            >
              <defs>
                <linearGradient id="areaPrimaryFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="areaSecondaryFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                className="stroke-border/60"
              />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0]?.payload as AreaTrendPoint | undefined;
                  if (!pt) return null;
                  return (
                    <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-[11px] space-y-1">
                      <div className="font-semibold text-foreground">{pt.name}</div>
                      <div className="font-mono tabular-nums space-y-0.5 text-muted-foreground">
                        <div>
                          {pt.primaryLabel}:{" "}
                          <strong className="text-primary">
                            {pt.primary.toLocaleString()}
                            {mode === "pareto" ? "%" : ""}
                          </strong>
                        </div>
                        <div>
                          {pt.secondaryLabel}:{" "}
                          <strong className="text-foreground">
                            {pt.secondary.toLocaleString()}
                            {mode === "pareto" ? "%" : ""}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="secondary"
                name={secondaryLabel}
                stroke="#94a3b8"
                strokeWidth={1.5}
                strokeDasharray={mode === "pareto" ? "4 3" : undefined}
                fill="url(#areaSecondaryFill)"
              />
              <Area
                type="monotone"
                dataKey="primary"
                name={primaryLabel}
                stroke="#3b82f6"
                strokeWidth={2}
                fill="url(#areaPrimaryFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
