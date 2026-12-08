// @vitest-environment jsdom
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as matchers from "@testing-library/jest-dom/matchers";
expect.extend(matchers);

import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SearchPage from "@/pages/SearchPage";
import { useMapStore } from "@/store/mapStore";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>(
    "react-router-dom",
  );
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("@/store/auth-store", () => ({
  useAuthStore: () => ({
    profile: { id: "admin-1", role: "admin" },
  }),
}));

vi.mock("@/services/spatial.service", () => ({
  spatialService: {
    getWilayahManifest: vi.fn().mockResolvedValue({
      kecamatan: [
        {
          idkec: "3510180",
          nmkec: "Banyuwangi",
          desa: [{ iddesa: "3510180001", nmdesa: "KEBALENAN" }],
        },
      ],
    }),
    getUserAssignments: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock("@/features/search/services/search.service", () => ({
  searchService: {
    loadSearchDataset: vi.fn().mockResolvedValue({
      slsGeoJson: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: { type: "Polygon", coordinates: [[[114.3, -8.2], [114.31, -8.2], [114.31, -8.21], [114.3, -8.2]]] },
            properties: {
              idsls_str: "35101800010001",
              nmsls: "RT 01 RW 02 DUSUN KRAJAN",
              iddesa: "3510180001",
            },
          },
        ],
      },
      results: [
        {
          id: "u-1",
          nama: "Toko Barokah Jaya",
          alamat: "Jl. Brawijaya No. 8",
          detail: "Kelontong",
          category: "usaha",
          categoryLabel: "Usaha Biasa",
          dotColor: "bg-amber-500",
          idkec: "3510180",
          iddesa: "3510180001",
          idsls: "35101800010001",
          kecName: "Banyuwangi",
          desaName: "KEBALENAN",
          dusun: "DUSUN KRAJAN",
          rtRw: "RT 1 / RW 2",
          lat: -8.215,
          lng: 114.368,
          hasCoords: true,
          isOutsideSls: false,
        },
        {
          id: "u-2",
          nama: "Toko Barokah Jaya",
          alamat: "Jl. Sudirman No. 99",
          detail: "Sembako",
          category: "usaha",
          categoryLabel: "Usaha Biasa",
          dotColor: "bg-amber-500",
          idkec: "3510180",
          iddesa: "3510180001",
          idsls: "35101800010001",
          kecName: "Banyuwangi",
          desaName: "KEBALENAN",
          dusun: "DUSUN KRAJAN",
          rtRw: "RT 1 / RW 2",
          lat: -8.245,
          lng: 114.412,
          hasCoords: true,
          isOutsideSls: true,
          deviationDistanceMeters: 520,
        },
      ],
    }),
  },
}));

describe("SearchPage integration test", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    useMapStore.setState({
      filterKecamatan: "Semua",
      filterDesa: "Semua",
      filterDusun: "Semua",
      filterSls: "Semua",
      filterNama: "",
      focusedClusterPoint: null,
      showUsaha: false,
      isStatisticsOpen: true,
    });
  });

  it(
    "narrows duplicate entity names using secondary address filter and syncs map focus on click",
    async () => {
      const user = userEvent.setup();
      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });

      render(
        <QueryClientProvider client={qc}>
          <MemoryRouter>
            <SearchPage />
          </MemoryRouter>
        </QueryClientProvider>,
      );

      expect(
        await screen.findByText("Jl. Brawijaya No. 8", {}, { timeout: 10000 }),
      ).toBeInTheDocument();
      expect(screen.getByText("Jl. Sudirman No. 99")).toBeInTheDocument();
      expect(screen.getByText(/Di luar SLS \(520m\)/i)).toBeInTheDocument();

      // Filter menggunakan kata kunci alamat untuk membedakan nama yang sama
      const addrInput = screen.getByPlaceholderText(/Contoh: Jl\. Diponegoro/i);
      fireEvent.change(addrInput, { target: { value: "Brawijaya" } });

      expect(screen.getByText("Jl. Brawijaya No. 8")).toBeInTheDocument();
      expect(screen.queryByText("Jl. Sudirman No. 99")).not.toBeInTheDocument();

      // Klik "Lihat di Peta" -> sinkron ke mapStore & pindah ke /dashboard
      await user.click(screen.getByRole("button", { name: /Lihat di Peta/i }));
      const state = useMapStore.getState();
      expect(state.filterKecamatan).toBe("3510180");
      expect(state.filterDesa).toBe("3510180001");
      expect(state.mapVisualizationMode).toBe("markers");
      expect(state.showUsaha).toBe(true);
      expect(state.isStatisticsOpen).toBe(false);
      expect(state.focusedClusterPoint).toMatchObject({
        lng: 114.368,
        lat: -8.215,
        title: "Toko Barokah Jaya",
      });
      expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
    },
    25000,
  );
});
