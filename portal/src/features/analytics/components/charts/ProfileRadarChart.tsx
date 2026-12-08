import { useMemo } from "react";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { Compass } from "lucide-react";
import {
  buildRadarProfileData,
  type RadarAxisPoint,
} from "../../utils/chartTransforms";
import type { SpatialStatisticsSummary } from "@/features/analytics/utils/statisticsAggregator";
import type { KecCompItem } from "@/features/analytics/hooks/use-kecamatan-comparison";

interface ProfileRadarChartProps {
  currentStats: SpatialStatisticsSummary;
  kecamatanData: KecCompItem[];
  regionLabel: string;
}

export function ProfileRadarChart({
  currentStats,
  kecamatanData,
  regionLabel,
}: ProfileRadarChartProps) {
  const data = useMemo(
    () => buildRadarProfileData(currentStats, kecamatanData),
    [currentStats, kecamatanData],
  );

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <Compass className="w-3.5 h-3.5 text-primary shrink-0" />
            Radar Profil Wilayah (+1 Insight)
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
            Skor 5 dimensi ternormalisasi vs rata-rata kecamatan
          </p>
        </div>
        <span className="rounded-md border bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
          0–100 Skala
        </span>
      </div>

      <div className="h-64 w-full p-3">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="70%">
            <PolarGrid className="stroke-border" />
            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10 }} />
            <Radar
              name={regionLabel}
              dataKey="active"
              stroke="#3b82f6"
              fill="#3b82f6"
              fillOpacity={0.32}
            />
            <Radar
              name="Rata-rata Kecamatan"
              dataKey="benchmark"
              stroke="#94a3b8"
              fill="#94a3b8"
              fillOpacity={0.14}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0]?.payload as RadarAxisPoint | undefined;
                if (!pt) return null;
                return (
                  <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-[11px] space-y-1">
                    <div className="font-semibold text-foreground">{pt.axis}</div>
                    <div className="font-mono tabular-nums space-y-0.5 text-muted-foreground">
                      <div>
                        Wilayah aktif:{" "}
                        <strong className="text-primary">{pt.activeRaw}</strong>{" "}
                        ({pt.active}/100)
                      </div>
                      <div>
                        Acuan rata-rata:{" "}
                        <strong className="text-foreground">
                          {pt.benchmarkRaw}
                        </strong>{" "}
                        ({pt.benchmark}/100)
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <Legend iconSize={8} wrapperStyle={{ fontSize: "11px" }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
