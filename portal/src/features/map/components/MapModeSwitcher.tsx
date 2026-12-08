import { CircleDot, Flame, Layers, MapPin } from "lucide-react";
import {
  useMapStore,
  type ChoroplethMetric,
  type MapVisualizationMode,
} from "@/store/mapStore";

const MODE_OPTIONS: Array<{
  id: MapVisualizationMode;
  label: string;
  description: string;
  icon: typeof MapPin;
}> = [
  {
    id: "markers",
    label: "Marker",
    description: "Titik detail per kategori",
    icon: MapPin,
  },
  {
    id: "heatmap",
    label: "Heatmap",
    description: "Peta panas kepadatan wilayah",
    icon: Flame,
  },
  {
    id: "bubble",
    label: "Bubble",
    description: "Gelembung proporsional per SLS",
    icon: CircleDot,
  },
  {
    id: "choropleth",
    label: "Choropleth",
    description: "Gradasi warna area poligon SLS",
    icon: Layers,
  },
];

const CHOROPLETH_METRICS: Array<{
  id: ChoroplethMetric;
  label: string;
  lowLabel: string;
  highLabel: string;
  gradientClass: string;
}> = [
  {
    id: "progress",
    label: "Progress (%)",
    lowLabel: "0%",
    highLabel: "100%",
    gradientClass: "from-red-500 via-amber-400 via-sky-400 to-emerald-500",
  },
  {
    id: "usaha",
    label: "Total Usaha",
    lowLabel: "Sepi",
    highLabel: "Padat",
    gradientClass: "from-slate-200 via-blue-400 to-violet-600",
  },
  {
    id: "digital",
    label: "Adopsi Digital",
    lowLabel: "0%",
    highLabel: "30%+",
    gradientClass: "from-slate-300 via-pink-400 to-rose-600",
  },
  {
    id: "entitas",
    label: "Total Entitas",
    lowLabel: "Sedikit",
    highLabel: "Tinggi",
    gradientClass: "from-slate-200 via-blue-500 to-purple-600",
  },
];

interface MapModeSwitcherProps {
  compact?: boolean;
}

export function MapModeSwitcher({ compact = false }: MapModeSwitcherProps) {
  const mode = useMapStore((s) => s.mapVisualizationMode);
  const setMode = useMapStore((s) => s.setMapVisualizationMode);

  if (!compact) {
    return (
      <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/40 p-1">
        {MODE_OPTIONS.map((opt) => {
          const isActive = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              title={opt.description}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
                isActive
                  ? "bg-background text-primary shadow-sm border"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <opt.icon className="h-3.5 w-3.5 shrink-0" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Mode visualisasi peta"
      className="inline-flex items-center gap-0.5 rounded-xl border border-border/70 bg-card/90 backdrop-blur-md p-1 shadow-lg"
    >
      {MODE_OPTIONS.map((opt) => {
        const isActive = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setMode(opt.id)}
            title={opt.description}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
            }`}
          >
            <opt.icon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MapVisualizationLegend() {
  const mode = useMapStore((s) => s.mapVisualizationMode);
  const choroplethMetric = useMapStore((s) => s.choroplethMetric);
  const setChoroplethMetric = useMapStore((s) => s.setChoroplethMetric);

  if (mode === "markers") return null;

  const activeMetric =
    CHOROPLETH_METRICS.find((m) => m.id === choroplethMetric) ??
    CHOROPLETH_METRICS[0];

  return (
    <div className="rounded-lg border border-border/70 bg-card/90 backdrop-blur-md px-3 py-2.5 shadow-lg text-[11px] space-y-2 max-w-[260px]">
      {mode === "heatmap" && (
        <>
          <div className="font-semibold text-foreground flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Kepadatan Spasial (Heatmap)
          </div>
          <div className="h-2 w-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 via-amber-400 to-rose-500" />
          <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
            <span>Rendah</span>
            <span>Sedang</span>
            <span>Padat</span>
          </div>
        </>
      )}

      {mode === "bubble" && (
        <>
          <div className="font-semibold text-foreground flex items-center gap-1.5">
            <CircleDot className="h-3.5 w-3.5 text-primary" />
            Bubble Proporsional SLS
          </div>
          <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-blue-400 inline-block" />
              Kecil
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full bg-amber-500 inline-block" />
              Sedang
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-4 w-4 rounded-full bg-pink-500 inline-block" />
              Padat
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground leading-tight">
            Ukuran &amp; warna mengikuti jumlah entitas per SLS.
          </p>
        </>
      )}

      {mode === "choropleth" && (
        <>
          <div className="font-semibold text-foreground flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-primary" />
            Choropleth Poligon SLS
          </div>
          <div className="grid grid-cols-2 gap-1">
            {CHOROPLETH_METRICS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setChoroplethMetric(m.id)}
                className={`rounded px-1.5 py-1 text-[10px] font-medium transition-colors text-left truncate ${
                  choroplethMetric === m.id
                    ? "bg-primary/15 text-primary border border-primary/40"
                    : "bg-muted/50 text-muted-foreground hover:text-foreground"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div
            className={`h-2 w-full rounded-full bg-gradient-to-r ${activeMetric.gradientClass}`}
          />
          <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
            <span>{activeMetric.lowLabel}</span>
            <span>{activeMetric.highLabel}</span>
          </div>
        </>
      )}
    </div>
  );
}
