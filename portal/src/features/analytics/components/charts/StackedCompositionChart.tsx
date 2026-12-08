import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Layers } from "lucide-react";
import {
  buildStackedCompositionData,
  type StackedCompositionRow,
} from "../../utils/chartTransforms";
import type { SlsRowItem } from "../../utils/slsAggregator";
import type { KecCompItem } from "../../hooks/use-kecamatan-comparison";

interface StackedCompositionChartProps {
  slsRows: SlsRowItem[];
  kecamatanData: KecCompItem[];
}

export function StackedCompositionChart({
  slsRows,
  kecamatanData,
}: StackedCompositionChartProps) {
  const data = useMemo(
    () => buildStackedCompositionData(slsRows, kecamatanData),
    [slsRows, kecamatanData],
  );

  const scopeTitle = slsRows.length > 0 ? "Desa / Kelurahan" : "Kecamatan";

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
        <div>
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-primary shrink-0" />
            100% Stacked Bar Komposisi ({scopeTitle})
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Proporsi relatif kategori ekonomi tanpa bias ukuran wilayah
          </p>
        </div>
        <span className="rounded-md border bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          Skala 100%
        </span>
      </div>

      <div className="h-64 w-full p-3">
        {data.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            Belum ada data komposisi wilayah.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 16, bottom: 4, left: 6 }}
            >
              <CartesianGrid
                horizontal={false}
                strokeDasharray="3 3"
                className="stroke-border/60"
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                unit="%"
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={92}
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fillOpacity: 0.06 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0]?.payload as
                    | StackedCompositionRow
                    | undefined;
                  if (!row) return null;
                  return (
                    <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-[11px] space-y-1">
                      <div className="font-semibold text-foreground">
                        {row.name}
                      </div>
                      <div className="font-mono tabular-nums space-y-0.5 text-muted-foreground">
                        <div>
                          Usaha Biasa:{" "}
                          <strong className="text-amber-500">
                            {row.usahaPct}%
                          </strong>{" "}
                          ({row.usahaRaw.toLocaleString()})
                        </div>
                        <div>
                          Usaha Digital:{" "}
                          <strong className="text-pink-500">
                            {row.digitalPct}%
                          </strong>{" "}
                          ({row.digitalRaw.toLocaleString()})
                        </div>
                        <div>
                          Pertanian:{" "}
                          <strong className="text-emerald-500">
                            {row.pertanianPct}%
                          </strong>{" "}
                          ({row.pertanianRaw.toLocaleString()})
                        </div>
                        <div>
                          Keluarga (KK):{" "}
                          <strong className="text-blue-500">{row.rtPct}%</strong>{" "}
                          ({row.rtRaw.toLocaleString()})
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend iconSize={8} wrapperStyle={{ fontSize: "10px" }} />
              <Bar
                dataKey="usahaPct"
                name="Usaha Biasa"
                stackId="pct"
                fill="#f59e0b"
              />
              <Bar
                dataKey="digitalPct"
                name="Digital"
                stackId="pct"
                fill="#ec4899"
              />
              <Bar
                dataKey="pertanianPct"
                name="Pertanian"
                stackId="pct"
                fill="#10b981"
              />
              <Bar
                dataKey="rtPct"
                name="KK"
                stackId="pct"
                fill="#3b82f6"
                radius={[0, 3, 3, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
