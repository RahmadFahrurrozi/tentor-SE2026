import { describe, it, expect } from "vitest";
import { processSlsData } from "@/utils/dataProcessing";
import { extractDusunAndSlsList } from "@/utils/slsHelper";
import {
  getEntityAddress,
  getEntityBangunanDetail,
  getEntityName,
} from "@/utils/spatialNormalizer";
import { buildSlsSummaryRows } from "@/features/analytics/utils/slsAggregator";
import type { SlsGeoJson } from "@/types/spatial.types";

describe("SLS processing & spatial normalization regression", () => {
  const sampleSlsGeoJson: SlsGeoJson = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [114.3, -8.3],
              [114.31, -8.3],
              [114.31, -8.31],
              [114.3, -8.31],
              [114.3, -8.3],
            ],
          ],
        },
        properties: {
          idsls_str: "35101210070002",
          nmsls: "RT 002 RW 01 DUSUN BLIBIS",
          idkec: "3510121",
          nmkec: "BLIMBINGSARI",
          iddesa: "3510121007",
          nmdesa: "PATOMAN",
        },
      },
    ],
  };

  it("preserves idsls_str and iddesa in processSlsData when raw features use idsls_str", () => {
    const processed = processSlsData(
      sampleSlsGeoJson,
      [{ idsls_str: "35101210070002", "nama final": "WARUNG KOPI" }],
      [],
      [],
      [{ idsls_str: "35101210070002", status_bangunan: "Bangunan Usaha" }],
    );

    expect(processed).not.toBeNull();
    expect(processed!.features).toHaveLength(1);
    const props = processed!.features[0].properties;
    expect(props.idsls_str).toBe("35101210070002");
    expect(props.iddesa).toBe("3510121007");
    expect(props.jumlah_usaha).toBe(1);
    expect(props.total_bangunan).toBe(1);

    const { dusunOptions, slsOptions } = extractDusunAndSlsList(
      processed,
      "3510121007",
      "Semua",
    );
    expect(dusunOptions.length).toBeGreaterThan(1);
    expect(slsOptions.length).toBeGreaterThan(1);

    const slsRows = buildSlsSummaryRows({
      dataSls: processed,
      filterDesa: "3510121007",
    });
    expect(slsRows).toHaveLength(1);
    expect(slsRows[0].idslsStr).toBe("35101210070002");
  });

  it("normalizes SE2026 bangunan records with nama final and status_bangunan", () => {
    const bangunanSe2026 = {
      "nama final": "TOKO SUMBER REJEKI",
      status_bangunan: "Bangunan Usaha",
      kategori_bangunan: "Pertokoan",
      idsls_str: "35101210070002",
    };

    expect(getEntityName(bangunanSe2026, "bangunan")).toBe("TOKO SUMBER REJEKI");
    expect(getEntityAddress(bangunanSe2026, "bangunan")).toBe(
      "SLS 35101210070002",
    );
    expect(getEntityBangunanDetail(bangunanSe2026)).toBe(
      "Pertokoan (Bangunan Usaha)",
    );
  });
});
