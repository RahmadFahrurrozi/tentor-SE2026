import { useState } from "react";
import { Flame, Layers, Maximize2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAnalyticsCharts } from "../hooks/use-analytics-charts";
import { ScatterQuadrantChart } from "./charts/ScatterQuadrantChart";
import { DistributionHistogram } from "./charts/DistributionHistogram";
import { CompositionTreemap } from "./charts/CompositionTreemap";
import { WaterfallBridgeChart } from "./charts/WaterfallBridgeChart";
import { AreaTrendChart } from "./charts/AreaTrendChart";
import { ProfileRadarChart } from "./charts/ProfileRadarChart";
import { StackedCompositionChart } from "./charts/StackedCompositionChart";
import { MatrixHeatmapCard } from "./charts/MatrixHeatmapCard";
import { useMapStore } from "@/store/mapStore";
import type { SpatialStatisticsSummary } from "@/features/analytics/utils/statisticsAggregator";
import type { SpatialDataResult } from "@/types/spatial.types";

type ChartGroupFilter = "all" | "distribution" | "trend";

interface AnalyticsChartsTabProps {
  spatialData: Partial<SpatialDataResult>;
  stats: SpatialStatisticsSummary;
  regionLabel: string;
  isExpanded: boolean;
  onExpandPanel: () => void;
}

export function AnalyticsChartsTab({
  spatialData,
  stats,
  regionLabel,
  isExpanded,
  onExpandPanel,
}: AnalyticsChartsTabProps) {
  const [group, setGroup] = useState<ChartGroupFilter>("all");
  const setMapVisualizationMode = useMapStore((s) => s.setMapVisualizationMode);
  const setStatisticsOpen = useMapStore((s) => s.setStatisticsOpen);

  const {
    slsRows,
    kecamatanData,
    prelistTotals,
    se2026Totals,
    prelistByKec,
  } = useAnalyticsCharts(spatialData, stats);

  const jumpToMapMode = (mode: "heatmap" | "bubble" | "choropleth") => {
    setMapVisualizationMode(mode);
    setStatisticsOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar filter sub-grup & shortcut mode peta (Heatmap / Bubble / Choropleth) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all" as const, label: "Semua Grafik (8)" },
            { id: "distribution" as const, label: "Korelasi, Distribusi & Komposisi" },
            { id: "trend" as const, label: "Waterfall, Area, Matrix & Radar" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setGroup(tab.id)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                group === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => jumpToMapMode("heatmap")}
            className="h-7 px-2.5 text-[11px] gap-1"
            title="Lihat kepadatan titik sebagai Heatmap di peta"
          >
            <Flame className="w-3 h-3 text-amber-500" /> Heatmap Peta
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => jumpToMapMode("bubble")}
            className="h-7 px-2.5 text-[11px] gap-1"
            title="Lihat gelembung proporsional per SLS di peta"
          >
            <Sparkles className="w-3 h-3 text-primary" /> Bubble Peta
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => jumpToMapMode("choropleth")}
            className="h-7 px-2.5 text-[11px] gap-1"
            title="Lihat gradasi warna poligon SLS (Choropleth) di peta"
          >
            <Layers className="w-3 h-3 text-emerald-500" /> Choropleth Peta
          </Button>
          {!isExpanded && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={onExpandPanel}
              className="h-7 px-2.5 text-[11px] gap-1"
            >
              <Maximize2 className="w-3 h-3" /> Layar Penuh
            </Button>
          )}
        </div>
      </div>

      {/* Grid Chart Analitik (1 col mobile/sheet, 2 col saat lebar) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {(group === "all" || group === "distribution") && (
          <>
            <ScatterQuadrantChart
              slsRows={slsRows}
              kecamatanData={kecamatanData}
            />
            <DistributionHistogram
              slsRows={slsRows}
              kecamatanData={kecamatanData}
            />
            <CompositionTreemap
              slsRows={slsRows}
              kecamatanData={kecamatanData}
            />
            <StackedCompositionChart
              slsRows={slsRows}
              kecamatanData={kecamatanData}
            />
          </>
        )}

        {(group === "all" || group === "trend") && (
          <>
            <WaterfallBridgeChart
              prelistTotals={prelistTotals}
              se2026Totals={se2026Totals}
              currentStats={stats}
            />
            <AreaTrendChart
              kecamatanData={kecamatanData}
              slsRows={slsRows}
              prelistByKec={prelistByKec}
            />
            <MatrixHeatmapCard
              slsRows={slsRows}
              kecamatanData={kecamatanData}
            />
            <ProfileRadarChart
              currentStats={stats}
              kecamatanData={kecamatanData}
              regionLabel={regionLabel}
            />
          </>
        )}
      </div>
    </div>
  );
}
