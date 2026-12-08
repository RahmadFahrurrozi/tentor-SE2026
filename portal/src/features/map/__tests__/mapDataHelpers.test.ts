import { describe, it, expect } from "vitest";
import {
  filterDataByDesaAndSearch,
  filterSlsByWilayah,
} from "@/features/map/utils/mapDataHelpers";
import { extractDusunAndSlsList } from "@/utils/slsHelper";
import type { SlsGeoJson, SpatialRecord } from "@/types/spatial.types";

const SAMPLE_SLS: SlsGeoJson = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: {
        type: "Polygon",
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
        nmsls: "RT 01 RW 01 DUSUN KRAJAN",
        iddesa: "3510180001",
        idkec: "3510180",
      },
    },
    {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [114.32, -8.2],
            [114.33, -8.2],
            [114.33, -8.21],
            [114.32, -8.2],
          ],
        ],
      },
      properties: {
        idsls_str: "35101800020001",
        nmsls: "RT 02 RW 01 DUSUN SUMBER",
        iddesa: "3510180002",
        idkec: "3510180",
      },
    },
  ],
};

describe("mapDataHelpers filtering unit tests", () => {
  it("keeps SLS polygons matching Desa and Dusun filters cleanly", () => {
    const { parsedSlsMap } = extractDusunAndSlsList(SAMPLE_SLS, "3510180001", "Semua");

    const filteredDesa = filterSlsByWilayah(
      SAMPLE_SLS,
      {
        filterKecamatan: "3510180",
        filterDesa: "3510180001",
        filterDusun: "Semua",
        filterSls: "Semua",
      },
      parsedSlsMap,
    );

    expect(filteredDesa?.features).toHaveLength(1);
    expect(filteredDesa?.features[0].properties.idsls_str).toBe("35101800010001");
  });

  it("filters point records by Desa and search query", () => {
    const records: SpatialRecord[] = [
      {
        idsls_str: "35101800010001",
        iddesa: "3510180001",
        nama: "Warung Kopi Krajan",
        alamat: "Jl. Brawijaya No. 5",
      },
      {
        idsls_str: "35101800020001",
        iddesa: "3510180002",
        nama: "Toko Sumber",
        alamat: "Jl. Sukowidi",
      },
    ];

    const { parsedSlsMap } = extractDusunAndSlsList(SAMPLE_SLS, "Semua", "Semua");
    const res = filterDataByDesaAndSearch(
      records,
      {
        filterDesa: "3510180001",
        filterDusun: "Semua",
        filterSls: "Semua",
        filterNama: "kopi",
      },
      parsedSlsMap,
    );

    expect(res).toHaveLength(1);
    expect(res[0].nama).toBe("Warung Kopi Krajan");
  });
});
