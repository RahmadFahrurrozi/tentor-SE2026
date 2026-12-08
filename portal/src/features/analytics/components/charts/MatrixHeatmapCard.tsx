import { useMemo, useState } from "react";
import { ArrowUpDown, Grid } from "lucide-react";
import {
  buildMatrixHeatmapData,
  type MatrixHeatmapRow,
} from "../../utils/chartTransforms";
import type { SlsRowItem } from "../../utils/slsAggregator";
import type { KecCompItem } from "../../hooks/use-kecamatan-comparison";

type SortCol = "usaha" | "digital" | "pertanian" | "rt" | "digitalPct";

interface MatrixHeatmapCardProps {
  slsRows: SlsRowItem[];
  kecamatanData: KecCompItem[];
}

function heatBg(ratio: number, rgb = "59, 130, 246"): string {
  const alpha = Math.max(0.05, Math.min(0.45, ratio * 0.42 + 0.04));
  return `rgba(${rgb}, ${alpha.toFixed(2)})`;
}

export function MatrixHeatmapCard({
  slsRows,
  kecamatanData,
}: MatrixHeatmapCardProps) {
  const [sortCol, setSortCol] = useState<SortCol>("usaha");
  const [sortAsc, setSortAsc] = useState(false);

  const rawRows = useMemo(
    () => buildMatrixHeatmapData(slsRows, kecamatanData),
    [slsRows, kecamatanData],
  );

  const rows = useMemo(() => {
    return [...rawRows].sort((a, b) => {
      const diff = a[sortCol] - b[sortCol];
      return sortAsc ? diff : -diff;
    });
  }, [rawRows, sortCol, sortAsc]);

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) {
      setSortAsc((p) => !p);
    } else {
      setSortCol(col);
      setSortAsc(false);
    }
  };

  const scopeTitle = slsRows.length > 0 ? "Desa" : "Kecamatan";

  const columns: Array<{ key: SortCol; label: string; rgb: string }> = [
    { key: "usaha", label: "Usaha", rgb: "245, 158, 11" },
    { key: "digital", label: "Digital", rgb: "236, 72, 153" },
    { key: "pertanian", label: "Pertanian", rgb: "16, 185, 129" },
    { key: "rt", label: "KK", rgb: "59, 130, 246" },
    { key: "digitalPct", label: "Digital %", rgb: "139, 92, 246" },
  ];

  const getHeatRatio = (row: MatrixHeatmapRow, col: SortCol): number => {
    if (col === "usaha") return row.usahaHeat;
    if (col === "digital") return row.digitalHeat;
    if (col === "pertanian") return row.pertanianHeat;
    if (col === "rt") return row.rtHeat;
    return row.digitalPctHeat;
  };

  return (
    <div className="rounded-lg border bg-background overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
        <div>
          <h4 className="text-xs font-semibold flex items-center gap-2">
            <Grid className="w-3.5 h-3.5 text-primary shrink-0" />
            Matrix Heatmap ({scopeTitle} × Indikator)
          </h4>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Klik header kolom untuk mengurutkan intensitas antar wilayah
          </p>
        </div>
        <span className="rounded-md border bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          {rows.length} {scopeTitle}
        </span>
      </div>

      <div className="h-64 overflow-auto">
        {rows.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
            Belum ada data matriks wilayah.
          </div>
        ) : (
          <table className="w-full text-[11px] text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-muted/90 backdrop-blur-sm border-b text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{scopeTitle}</th>
                {columns.map((c) => (
                  <th key={c.key} className="px-2 py-2 font-medium text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort(c.key)}
                      className={`inline-flex items-center gap-1 hover:text-foreground ${
                        sortCol === c.key ? "text-primary font-semibold" : ""
                      }`}
                    >
                      <span>{c.label}</span>
                      <ArrowUpDown className="h-2.5 w-2.5" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((row) => (
                <tr key={row.name} className="hover:bg-muted/20">
                  <td className="px-3 py-1.5 font-medium text-foreground truncate max-w-[120px]">
                    {row.name}
                  </td>
                  {columns.map((c) => {
                    const rawVal = row[c.key];
                    const ratio = getHeatRatio(row, c.key);
                    return (
                      <td
                        key={c.key}
                        className="px-2 py-1.5 text-right font-mono tabular-nums text-foreground"
                        style={{ backgroundColor: heatBg(ratio, c.rgb) }}
                      >
                        {c.key === "digitalPct"
                          ? `${rawVal}%`
                          : rawVal.toLocaleString()}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
