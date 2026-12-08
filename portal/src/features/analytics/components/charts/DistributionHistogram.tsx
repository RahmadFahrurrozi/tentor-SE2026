import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildHistogramBins,
  type HistogramMetric,
} from "../../utils/chartTransforms";
import type { SlsRowItem } from "@/features/analytics/utils/slsAggregator";
import type { KecCompItem } from "@/features/analytics/hooks/use-kecamatan-comparison";

const METRIC_LABELS: Record<HistogramMetric, string> = {
  progress: "Progress Kunjungan (%)",
  usaha: "Jumlah Usaha / Unit",
  bangunan: "Jumlah Bangunan / Unit",
};

interface DistributionHistogramProps {
  slsRows: SlsRowItem[];
  kecamatanData: KecCompItem[];
}

export function DistributionHistogram({
  slsRows,
  kecamatanData,
}: DistributionHistogramProps) {
  const [metric, setMetric] = useState<HistogramMetric>("usaha");

  const hist = useMemo(
    () => buildHistogramBins(slsRows, kecamatanData, metric),
    [slsRows, kecamatanData, metric],
  );

  const unitName = slsRows.length > 0 ? "SLS" : "Kecamatan";

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <BarChart2 className="w-3.5 h-3.5 text-primary shrink-0" />
            Histogram Distribusi ({unitName})
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5 font-mono tabular-nums">
            Mean: {hist.mean.toLocaleString()} · Median: {hist.median.toLocaleString()} ({hist.totalUnits} {unitName})
          </p>
        </div>

        <Select
          value={metric}
          onValueChange={(v) => setMetric(v as HistogramMetric)}
        >
          <SelectTrigger className="h-7 w-[170px] text-[11px] px-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {(Object.keys(METRIC_LABELS) as HistogramMetric[]).map((m) => (
              <SelectItem key={m} value={m} className="text-xs">
                {METRIC_LABELS[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="h-64 w-full p-3">
        {hist.bins.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            Belum ada data untuk distribusi frekuensi.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={hist.bins}
              barCategoryGap={1}
              margin={{ top: 10, right: 12, bottom: 8, left: 0 }}
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                className="stroke-border/60"
              />
              <XAxis
                dataKey="range"
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={34}
                allowDecimals={false}
              />
              <Tooltip
                cursor={{ fillOpacity: 0.08 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const bin = payload[0]?.payload as {
                    range: string;
                    count: number;
                    pct: number;
                  };
                  return (
                    <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-[11px]">
                      <div className="font-semibold text-foreground">
                        Interval: {bin.range}
                      </div>
                      <div className="font-mono tabular-nums text-muted-foreground mt-1">
                        {bin.count.toLocaleString()} {unitName} ({bin.pct}%)
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="count"
                className="fill-primary/85"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
