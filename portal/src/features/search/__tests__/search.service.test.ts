import { describe, it, expect, vi, beforeEach } from "vitest";
import { searchService } from "@/features/search/services/search.service";
import { spatialService } from "@/services/spatial.service";

vi.mock("@/services/spatial.service", () => ({
  spatialService: {
    getKecamatanChunks: vi.fn(),
  },
}));

describe("search.service unit tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enriches entity results with desaName, parsed dusun/rtRw, coordinates, and aggregates slsGeoJson", async () => {
    vi.mocked(spatialService.getKecamatanChunks).mockResolvedValue({
      usaha: [
        {
          id: "u-1",
          "nama final": "Toko Berkah",
          "alamat final": "Jl. Diponegoro No. 12",
          idsls_str: "35101800010001",
          iddesa: "3510180001",
          "lat final": -8.21,
          "long final": 114.37,
          kategori: "Perdagangan",
        },
        {
          id: "u-outside",
          "nama final": "Warung Nyasar",
          "alamat final": "Jl. Luar SLS",
          idsls_str: "35101800010001",
          iddesa: "3510180001",
          "lat final": -8.25,
          "long final": 114.42,
        },
      ],
      usahaDigital: [
        {
          id: "ud-1",
          nama_usaha: "Shopee Banyuwangi",
          alamat: "Gang Anggrek",
          idsls_str: "35101800010001",
          iddesa: "3510180001",
        },
      ],
      usahaPertanian: [],
      rumahTangga: [],
      bangunan: [],
      bangunanLainnya: [],
      sls: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [114.36, -8.2],
                  [114.38, -8.2],
                  [114.38, -8.22],
                  [114.36, -8.22],
                  [114.36, -8.2],
                ],
              ],
            },
            properties: {
              idsls_str: "35101800010001",
              nmsls: "RT 01 RW 02 DUSUN KRAJAN",
              iddesa: "3510180001",
              nmdesa: "KEBALENAN",
            },
          },
        ],
      },
    });

    const response = await searchService.loadSearchDataset({
      kecIds: [{ idkec: "3510180", kecName: "Banyuwangi" }],
      desaNameMap: { "3510180001": "KEBALENAN" },
      selectedKabupaten: "3510",
      activeDatasetVersion: "se2026",
    });

    expect(response.slsGeoJson?.features).toHaveLength(1);
    expect(response.results).toHaveLength(3);

    const toko = response.results[0];
    expect(toko).toMatchObject({
      nama: "Toko Berkah",
      alamat: "Jl. Diponegoro No. 12",
      desaName: "KEBALENAN",
      dusun: "DUSUN KRAJAN",
      rtRw: "RT 1 / RW 2",
      hasCoords: true,
      isOutsideSls: false,
      category: "usaha",
    });

    const nyasar = response.results[1];
    expect(nyasar).toMatchObject({
      nama: "Warung Nyasar",
      hasCoords: true,
      isOutsideSls: true,
      category: "usaha",
    });

    const digital = response.results[2];
    expect(digital).toMatchObject({
      nama: "Shopee Banyuwangi",
      hasCoords: false,
      isOutsideSls: false,
      category: "usaha-digital",
    });
  });
});
