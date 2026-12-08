import React, { useCallback, useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import { Map } from "@/components/ui/map";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_KABUPATEN_ID } from "@/config/regionConfig";
import { spatialService } from "@/services/spatial.service";
import { calculateBbox } from "@/utils/dataProcessing";
import { normalizeSlsId } from "@/utils/slsHelper";
import type { BoundaryGeoJson } from "@/types/spatial.types";

interface AssignmentMapProps {
  assignments: string[];
  role: string;
}

const AssignmentMap: React.FC<AssignmentMapProps> = ({ assignments }) => {
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [geoData, setGeoData] = useState<BoundaryGeoJson | null>(null);
  const [loading, setLoading] = useState(true);

  const handleMapRef = useCallback((instance: maplibregl.Map | null) => {
    mapRef.current = instance;
    setMapInstance(instance);
  }, []);

  useEffect(() => {
    spatialService
      .getDesaBoundary(DEFAULT_KABUPATEN_ID)
      .then((data) => {
        setGeoData(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading map data:", err);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const map = mapInstance;
    if (!map || !geoData) return;

    const normalizedAssignments = new Set(
      assignments.map((id) => normalizeSlsId(id)).filter(Boolean),
    );

    const renderLayer = () => {
      if (!geoData) return;

      const updatedGeoData: BoundaryGeoJson = {
        ...geoData,
        features: geoData.features.map((f) => {
          const idkec = normalizeSlsId(f.properties?.idkec ?? f.properties?.id_kec);
          const iddesa = normalizeSlsId(f.properties?.iddesa ?? f.properties?.id_desa);
          const isAssigned =
            normalizedAssignments.has(iddesa) || normalizedAssignments.has(idkec);
          return {
            ...f,
            properties: {
              ...f.properties,
              isAssigned,
            },
          };
        }),
      };

      const existingSrc = map.getSource("assignment-source") as
        | maplibregl.GeoJSONSource
        | undefined;
      if (existingSrc) {
        existingSrc.setData(updatedGeoData);
      } else {
        map.addSource("assignment-source", {
          type: "geojson",
          data: updatedGeoData,
        });

        map.addLayer({
          id: "assignment-fill",
          type: "fill",
          source: "assignment-source",
          paint: {
            "fill-color": [
              "case",
              ["==", ["get", "isAssigned"], true],
              "#4f46e5",
              "#e2e8f0",
            ],
            "fill-opacity": [
              "case",
              ["==", ["get", "isAssigned"], true],
              0.65,
              0.25,
            ],
          },
        });

        map.addLayer({
          id: "assignment-line",
          type: "line",
          source: "assignment-source",
          paint: {
            "line-color": [
              "case",
              ["==", ["get", "isAssigned"], true],
              "#3730a3",
              "#cbd5e1",
            ],
            "line-width": [
              "case",
              ["==", ["get", "isAssigned"], true],
              1.6,
              0.8,
            ],
          },
        });
      }

      const assignedFeatures = updatedGeoData.features.filter((f) =>
        Boolean(f.properties?.isAssigned),
      );
      if (assignedFeatures.length > 0) {
        const bbox = calculateBbox({
          type: "FeatureCollection",
          features: assignedFeatures,
        });
        if (bbox) {
          map.fitBounds(
            [
              [bbox[0], bbox[1]],
              [bbox[2], bbox[3]],
            ],
            { padding: 28, maxZoom: 14, duration: 700 },
          );
        }
      }
    };

    if (map.isStyleLoaded() || map.loaded()) {
      renderLayer();
    } else {
      map.once("load", renderLayer);
    }

    return () => {
      map.off("load", renderLayer);
    };
  }, [mapInstance, geoData, assignments]);

  if (loading) {
    return <Skeleton className="w-full h-full" />;
  }

  return (
    <div className="w-full h-full relative">
      <Map
        ref={handleMapRef}
        center={[114.3691, -8.2192]}
        zoom={10}
        pitch={0}
        bearing={0}
      />
    </div>
  );
};

export default AssignmentMap;
