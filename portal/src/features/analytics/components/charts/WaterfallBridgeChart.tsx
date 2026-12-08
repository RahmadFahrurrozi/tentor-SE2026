import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GitCommitVertical } from "lucide-react";
import {
  buildWaterfallBridge,
  type EntityTotalsSnapshot,
  type WaterfallStep,
} from "../../utils/chartTransforms";
import type { SpatialStatisticsSummary } from "@/features/analytics/utils/statisticsAggregator";

interface WaterfallBridgeChartProps {
  prelistTotals: EntityTotalsSnapshot | null;
  se2026Totals: EntityTotalsSnapshot | null;
  currentStats: SpatialStatisticsSummary;
}

const STEP_COLOR: Record<WaterfallStep["kind"], string> = {
  baseline: "#64748b",
  increase: "#10b981",
  decrease: "#ef4444",
  total: "#3b82f6",
};

export function WaterfallBridgeChart({
  prelistTotals,
  se2026Totals,
  currentStats,
}: WaterfallBridgeChartProps) {
  const canCompareVersions = Boolean(prelistTotals && se2026Totals);
  const [mode, setMode] = useState<"version-delta" | "entity-breakdown">(
    canCompareVersions ? "version-delta" : "entity-breakdown",
  );

  const effectiveMode =
    mode === "version-delta" && canCompareVersions
      ? "version-delta"
      : "entity-breakdown";

  const steps = useMemo(
    () =>
      buildWaterfallBridge({
        mode: effectiveMode,
        prelistTotals,
        se2026Totals,
        currentStats,
      }),
    [effectiveMode, prelistTotals, se2026Totals, currentStats],
  );

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b">
        <div>
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <GitCommitVertical className="w-3.5 h-3.5 text-primary shrink-0" />
            Waterfall Chart (Kontribusi &amp; Delta)
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {effectiveMode === "version-delta"
              ? "Perubahan bertahap Baseline Prelist → SE 2026"
              : "Akumulasi komponen pembentuk total entitas wilayah"}
          </p>
        </div>

        {canCompareVersions && (
          <div className="inline-flex rounded-md border bg-muted/40 p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setMode("version-delta")}
              className={`rounded px-2 py-1 font-medium transition-colors ${
                effectiveMode === "version-delta"
                  ? "bg-background text-foreground shadow-sm border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Prelist → SE 2026
            </button>
            <button
              type="button"
              onClick={() => setMode("entity-breakdown")}
              className={`rounded px-2 py-1 font-medium transition-colors ${
                effectiveMode === "entity-breakdown"
                  ? "bg-background text-foreground shadow-sm border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Komponen
            </button>
          </div>
        )}
      </div>

      <div className="h-64 w-full p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={steps}
            margin={{ top: 10, right: 12, bottom: 8, left: 0 }}
          >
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
              width={44}
            />
            <Tooltip
              cursor={{ fillOpacity: 0.06 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const step = payload[0]?.payload as WaterfallStep | undefined;
                if (!step) return null;
                const prefix =
                  step.kind === "increase" && step.delta > 0 ? "+" : "";
                return (
                  <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-[11px] space-y-0.5">
                    <div className="font-semibold text-foreground">
                      {step.name}
                    </div>
                    <div className="font-mono tabular-nums text-muted-foreground">
                      Nilai langkah:{" "}
                      <strong className="text-foreground">
                        {prefix}
                        {step.delta.toLocaleString()}
                      </strong>
                    </div>
                    <div className="font-mono tabular-nums text-muted-foreground">
                      Posisi kumulatif:{" "}
                      <strong className="text-foreground">
                        {step.endTotal.toLocaleString()}
                      </strong>
                    </div>
                  </div>
                );
              }}
            />
            {/* Base transparan untuk menaikkan batang ke titik awal langkah */}
            <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
            <Bar dataKey="value" stackId="wf" radius={[3, 3, 3, 3]}>
              {steps.map((step, i) => (
                <Cell key={`wf-${i}`} fill={STEP_COLOR[step.kind]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
