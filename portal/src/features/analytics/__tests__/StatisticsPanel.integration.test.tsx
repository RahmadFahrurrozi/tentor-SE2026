// @vitest-environment jsdom
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as matchers from "@testing-library/jest-dom/matchers";
expect.extend(matchers);

import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { StatisticsPanel } from "@/features/analytics/components/StatisticsPanel";
import { useMapStore } from "@/store/mapStore";

let currentRole = "admin";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    storage: {
      from: () => ({
        getPublicUrl: (path: string) => ({
          data: { publicUrl: `https://example.supabase.co/${path}` },
        }),
      }),
    },
    from: () => ({
      select: () => ({
        eq: async () => ({ data: [], error: null }),
      }),
    }),
  },
}));

vi.mock("@/store/auth-store", () => ({
  useAuthStore: (
    selector?: (state: {
      profile: { id: string; role: string; full_name: string; email: string };
    }) => unknown,
  ) => {
    const state = {
      profile: {
        id: "u1",
        role: currentRole,
        full_name: "Test User",
        email: "test@bps.go.id",
      },
    };
    return selector ? selector(state) : state;
  },
}));

// Mock recharts supaya SVG layout tidak perlu DOM measurement asli di jsdom
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  ),
  PieChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Pie: () => <div data-testid="pie-chart" />,
  Cell: () => null,
  Legend: () => null,
  BarChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Bar: () => <div data-testid="bar-chart" />,
  ScatterChart: ({ children }: { children?: ReactNode }) => (
    <div data-testid="scatter-chart">{children}</div>
  ),
  Scatter: () => null,
  AreaChart: ({ children }: { children?: ReactNode }) => (
    <svg data-testid="area-chart">{children}</svg>
  ),
  Area: () => null,
  RadarChart: ({ children }: { children?: ReactNode }) => (
    <div data-testid="radar-chart">{children}</div>
  ),
  Radar: () => null,
  PolarGrid: () => null,
  PolarAngleAxis: () => null,
  Treemap: ({ children }: { children?: ReactNode }) => (
    <div data-testid="treemap-chart">{children}</div>
  ),
  CartesianGrid: () => null,
  ReferenceLine: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
}));

function renderPanel(
  spatialData: Parameters<typeof StatisticsPanel>[0]["spatialData"],
) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <StatisticsPanel spatialData={spatialData} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("StatisticsPanel integration & role protection", () => {
  const mockSpatialData = {
    dataBangunan: [{ id: 1 }, { id: 2 }],
    dataUsaha: [{ id: "u1", idsls_str: "35101800010001" }],
    dataUsahaDigital: [],
    dataUsahaPertanian: [],
    dataRumahTangga: [{ id: "r1", idsls_str: "35101800010001" }],
    dataSls: {
      type: "FeatureCollection" as const,
      features: [
        {
          type: "Feature" as const,
          geometry: {
            type: "Polygon" as const,
            coordinates: [
              [
                [114.3, -8.2],
                [114.31, -8.2],
                [114.31, -8.21],
                [114.3, -8.2],
              ],
            ],
          },
          properties: {
            idsls_str: "35101800010001",
            nmsls: "RT 01 RW 01",
            iddesa: "3510180001",
            nmdesa: "KEBALENAN",
            idkec: "3510180",
            nmkec: "BANYUWANGI",
          },
        },
      ],
    },
    wilayahManifest: {
      kecamatan: [
        {
          idkec: "3510180",
          nmkec: "BANYUWANGI",
          desa: [{ iddesa: "3510180001", nmdesa: "KEBALENAN" }],
        },
      ],
    },
  } as Parameters<typeof StatisticsPanel>[0]["spatialData"];

  beforeEach(() => {
    cleanup();
    useMapStore.setState({
      isStatisticsOpen: true,
      isStatisticsExpanded: false,
      mapVisualizationMode: "markers",
      filterKecamatan: "3510180",
      filterDesa: "Semua",
    });
  });

  it("renders export buttons when user is Admin", () => {
    currentRole = "admin";
    renderPanel(mockSpatialData);

    expect(screen.getAllByText("Excel").length).toBeGreaterThan(0);
    expect(screen.getAllByText("CSV").length).toBeGreaterThan(0);
    expect(screen.getAllByText("GeoJSON").length).toBeGreaterThan(0);
  });

  it("hides export buttons when user is non-admin (PPL)", () => {
    currentRole = "ppl";
    renderPanel(mockSpatialData);

    expect(screen.queryByText("CSV")).not.toBeInTheDocument();
    expect(screen.queryByText("Excel")).not.toBeInTheDocument();
    expect(screen.queryByText("GeoJSON")).not.toBeInTheDocument();
    expect(screen.getByText("PPL")).toBeInTheDocument();
  });

  it(
    "switches to 'Analitik & tren' tab, renders all 6 analytical charts, and jumps to Heatmap map mode",
    async () => {
      currentRole = "admin";
      const user = userEvent.setup();
      renderPanel(mockSpatialData);

      const analitikTab = screen.getByRole("button", { name: /Analitik & tren/i });
      await user.click(analitikTab);

      expect(
        await screen.findByText(/Scatter Plot & Kuadran/i, {}, { timeout: 10000 }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Histogram Distribusi/i)).toBeInTheDocument();
      expect(screen.getByText(/Treemap Komposisi/i)).toBeInTheDocument();
      expect(screen.getByText(/100% Stacked Bar Komposisi/i)).toBeInTheDocument();
      expect(screen.getByText(/Waterfall Chart/i)).toBeInTheDocument();
      expect(screen.getByText(/Area Chart/i)).toBeInTheDocument();
      expect(screen.getByText(/Matrix Heatmap/i)).toBeInTheDocument();
      expect(screen.getByText(/Radar Profil Wilayah/i)).toBeInTheDocument();

      // Klik shortcut Heatmap Peta menutup panel dan mengubah mode visualisasi peta
      await user.click(screen.getByRole("button", { name: /Heatmap Peta/i }));
      expect(useMapStore.getState().mapVisualizationMode).toBe("heatmap");
      expect(useMapStore.getState().isStatisticsOpen).toBe(false);
    },
    15000,
  );
});
