// @vitest-environment jsdom
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
expect.extend(matchers);

import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { StatisticsPanel } from "@/components/dashboard/StatisticsPanel";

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
  useAuthStore: (selector?: (state: { profile: { id: string; role: string; full_name: string; email: string } }) => unknown) => {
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

// Mock recharts
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Pie: () => <div data-testid="pie-chart" />,
  Cell: () => null,
  Legend: () => null,
  BarChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Bar: () => <div data-testid="bar-chart" />,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
}));

describe("StatisticsPanel integration & role protection", () => {
  const mockSpatialData = {
    dataBangunan: [{ id: 1 }, { id: 2 }],
    dataUsaha: [{ id: "u1" }],
    dataUsahaDigital: [],
    dataUsahaPertanian: [],
    dataRumahTangga: [{ id: "r1" }],
    dataSls: { type: "FeatureCollection" as const, features: [] },
    wilayahManifest: { kecamatan: [] },
  } as Parameters<typeof StatisticsPanel>[0]["spatialData"];

  beforeEach(() => {
    cleanup();
  });

  it("should render export buttons when user is Admin", () => {
    currentRole = "admin";

    render(
      <MemoryRouter>
        <StatisticsPanel
          spatialData={mockSpatialData}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText("Excel").length).toBeGreaterThan(0);
    expect(screen.getAllByText("CSV").length).toBeGreaterThan(0);
    expect(screen.getAllByText("GeoJSON").length).toBeGreaterThan(0);
  });

  it("should hide export buttons when user is non-admin (PPL)", () => {
    currentRole = "ppl";

    render(
      <MemoryRouter>
        <StatisticsPanel
          spatialData={mockSpatialData}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText("CSV")).not.toBeInTheDocument();
    expect(screen.queryByText("Excel")).not.toBeInTheDocument();
    expect(screen.queryByText("GeoJSON")).not.toBeInTheDocument();
    expect(screen.getByText("PPL")).toBeInTheDocument();
  });
});
