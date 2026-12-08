import { useMemo, useState } from "react";
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ScatterChart as ScatterIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildScatterData,
  type ScatterMetricPoint,
} from "../../utils/chartTransforms";
import type { SlsRowItem } from "@/features/analytics/utils/slsAggregator";
import type { KecCompItem } from "@/features/analytics/hooks/use-kecamatan-comparison";

type PairPreset = "bangunan-usaha" | "usaha-digital" | "kk-usaha";

const PAIR_CONFIG: Record<
  PairPreset,
  {
    label: string;
    xKey: keyof ScatterMetricPoint;
    yKey: keyof ScatterMetricPoint;
    xLabel: string;
    yLabel: string;
  }
> = {
  "bangunan-usaha": {
    label: "Bangunan vs Usaha",
    xKey: "bangunan",
    yKey: "usaha",
    xLabel: "Total Bangunan",
    yLabel: "Total Usaha",
  },
  "usaha-digital": {
    label: "Usaha Biasa vs Digital",
    xKey: "usahaBiasa",
    yKey: "digital",
    xLabel: "Usaha Biasa",
    yLabel: "Usaha Digital",
  },
  "kk-usaha": {
    label: "Keluarga (KK) vs Usaha",
    xKey: "kk",
    yKey: "usaha",
    xLabel: "Keluarga (KK)",
    yLabel: "Total Usaha",
  },
};

interface ScatterQuadrantChartProps {
  slsRows: SlsRowItem[];
  kecamatanData: KecCompItem[];
}

export function ScatterQuadrantChart({
  slsRows,
  kecamatanData,
}: ScatterQuadrantChartProps) {
  const [preset, setPreset] = useState<PairPreset>("bangunan-usaha");
  const cfg = PAIR_CONFIG[preset];

  const series = useMemo(
    () => buildScatterData(slsRows, kecamatanData),
    [slsRows, kecamatanData],
  );

  const avgX =
    preset === "bangunan-usaha"
      ? series.avgBangunan
      : preset === "usaha-digital"
        ? Math.round(
            series.points.reduce((s, p) => s + p.usahaBiasa, 0) /
              Math.max(1, series.points.length),
          )
        : series.avgRt;

  const avgY = preset === "usaha-digital" ? series.avgDigital : series.avgUsaha;

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <ScatterIcon className="w-3.5 h-3.5 text-primary shrink-0" />
            Scatter Plot &amp; Kuadran ({series.unitLabel})
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Korelasi antar variabel &amp; garis rata-rata kuadran
          </p>
        </div>

        <Select
          value={preset}
          onValueChange={(v) => setPreset(v as PairPreset)}
        >
          <SelectTrigger className="h-7 w-[170px] text-[11px] px-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {(Object.keys(PAIR_CONFIG) as PairPreset[]).map((key) => (
              <SelectItem key={key} value={key} className="text-xs">
                {PAIR_CONFIG[key].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="h-64 w-full p-3">
        {series.points.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            Belum ada data wilayah untuk ditampilkan.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 16, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" />
              <XAxis
                type="number"
                dataKey={cfg.xKey}
                name={cfg.xLabel}
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="number"
                dataKey={cfg.yKey}
                name={cfg.yLabel}
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={42}
              />
              <ReferenceLine
                x={avgX}
                stroke="#94a3b8"
                strokeDasharray="4 4"
              />
              <ReferenceLine
                y={avgY}
                stroke="#94a3b8"
                strokeDasharray="4 4"
              />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0]?.payload as ScatterMetricPoint | undefined;
                  if (!pt) return null;
                  return (
                    <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-[11px] space-y-1">
                      <div className="font-semibold text-foreground">{pt.name}</div>
                      <div className="text-muted-foreground">{pt.subLabel}</div>
                      <div className="font-mono tabular-nums pt-1 border-t space-y-0.5">
                        <div>
                          {cfg.xLabel}:{" "}
                          <strong>{Number(pt[cfg.xKey]).toLocaleString()}</strong>
                        </div>
                        <div>
                          {cfg.yLabel}:{" "}
                          <strong>{Number(pt[cfg.yKey]).toLocaleString()}</strong>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Scatter
                name={series.unitLabel}
                data={series.points}
                className="fill-primary/75 stroke-primary"
              />
            </ScatterChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
