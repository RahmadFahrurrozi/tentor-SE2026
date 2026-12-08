import { useMemo } from "react";
import { ResponsiveContainer, Tooltip, Treemap } from "recharts";
import { LayoutGrid } from "lucide-react";
import { buildTreemapData } from "../../utils/chartTransforms";
import type { SlsRowItem } from "@/features/analytics/utils/slsAggregator";
import type { KecCompItem } from "@/features/analytics/hooks/use-kecamatan-comparison";

interface TreemapCellProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  value?: number;
  fill?: string;
  depth?: number;
}

function CustomTreemapCell(props: TreemapCellProps) {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    name = "",
    value = 0,
    fill = "#3b82f6",
    depth = 0,
  } = props;

  if (depth === 0 || width <= 4 || height <= 4) {
    return <g />;
  }

  const showLabel = width > 56 && height > 28;
  const showValue = width > 56 && height > 44;

  return (
    <g>
      <rect
        x={x + 1}
        y={y + 1}
        width={Math.max(0, width - 2)}
        height={Math.max(0, height - 2)}
        rx={4}
        fill={fill}
        fillOpacity={depth === 1 ? 0.16 : 0.84}
        stroke="hsl(var(--background))"
        strokeWidth={1.5}
      />
      {showLabel && (
        <text
          x={x + 8}
          y={y + 18}
          fill={depth === 1 ? "currentColor" : "#ffffff"}
          fontSize={10}
          fontWeight={600}
          className="pointer-events-none select-none fill-foreground"
        >
          {name.length > 16 ? `${name.slice(0, 14)}…` : name}
        </text>
      )}
      {showValue && (
        <text
          x={x + 8}
          y={y + 32}
          fill={depth === 1 ? "currentColor" : "rgba(255,255,255,0.88)"}
          fontSize={10}
          fontFamily="monospace"
          className="pointer-events-none select-none"
        >
          {Number(value).toLocaleString()}
        </text>
      )}
    </g>
  );
}

interface CompositionTreemapProps {
  slsRows: SlsRowItem[];
  kecamatanData: KecCompItem[];
}

export function CompositionTreemap({
  slsRows,
  kecamatanData,
}: CompositionTreemapProps) {
  const treeData = useMemo(
    () => buildTreemapData(slsRows, kecamatanData),
    [slsRows, kecamatanData],
  );

  const scopeTitle = slsRows.length > 0 ? "Desa / Kelurahan" : "Kecamatan";

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
        <div>
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <LayoutGrid className="w-3.5 h-3.5 text-primary shrink-0" />
            Treemap Komposisi ({scopeTitle})
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Proporsi hierarkis entitas per wilayah &amp; kategori
          </p>
        </div>
        <span className="rounded-md border bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          Top Wilayah
        </span>
      </div>

      <div className="h-64 w-full p-3">
        {treeData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            Belum ada data komposisi wilayah.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <Treemap
              data={treeData}
              dataKey="size"
              aspectRatio={4 / 3}
              stroke="#fff"
              content={<CustomTreemapCell />}
            >
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const node = payload[0]?.payload as {
                    name?: string;
                    value?: number;
                  };
                  return (
                    <div className="rounded-lg border bg-card px-3 py-2 shadow-md text-[11px]">
                      <div className="font-semibold text-foreground">
                        {node.name}
                      </div>
                      <div className="font-mono tabular-nums text-muted-foreground mt-0.5">
                        Jumlah:{" "}
                        <strong className="text-foreground">
                          {Number(node.value ?? 0).toLocaleString()}
                        </strong>
                      </div>
                    </div>
                  );
                }}
              />
            </Treemap>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
