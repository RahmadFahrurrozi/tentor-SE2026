import type { Feature, FeatureCollection, Geometry, MultiPolygon, Point, Polygon } from "geojson";

export type GeoJsonPolygonOrMulti = Polygon | MultiPolygon;

export interface SpatialRecord {
  id?: string | number | null;
  id_bangunan?: string | number | null;
  id_usaha?: string | number | null;
  id_rt?: string | number | null;
  assignment_id?: string | number | null;
  idsls_str?: string | null;
  "idsls final"?: string | number | null;
  idsls_final?: string | number | null;
  idsls?: string | number | null;
  id_sls?: string | number | null;
  IDSLS?: string | number | null;
  kode_sls?: string | number | null;
  iddesa?: string | null;
  id_desa?: string | null;
  desa_id?: string | null;
  kode_desa?: string | null;
  idkec?: string | null;
  id_kec?: string | null;
  "lat final"?: number | string | null;
  "long final"?: number | string | null;
  lat?: number | string | null;
  latitude?: number | string | null;
  geotag_latitude?: number | string | null;
  long?: number | string | null;
  lon?: number | string | null;
  lng?: number | string | null;
  longitude?: number | string | null;
  geotag_longitude?: number | string | null;
  "nama final"?: string | null;
  nama?: string | null;
  nama_usaha?: string | null;
  nama_krt?: string | null;
  nama_kk?: string | null;
  nama_kpl?: string | null;
  nama_bangunan?: string | null;
  nm_project?: string | null;
  nama_project?: string | null;
  "alamat final"?: string | null;
  alamat?: string | null;
  alamat_usaha?: string | null;
  alamat_lengkap?: string | null;
  alamat_project?: string | null;
  deskripsi_project?: string | null;
  kategori?: string | null;
  kategori_landmark?: string | null;
  tipe_landmark?: string | null;
  jenis_rt?: string | null;
  status?: string | null;
  status_bangunan?: string | null;
  status_kunjungan?: string | null;
  no_bang?: string | number | null;
  jml_usaha?: number | null;
  geometry?: string | Geometry | null;
  geom?: string | Geometry | null;
  is_synthetic?: boolean;
  is_mixed?: boolean;
  near_usaha?: string;
  near_rt?: string;
  is_anomaly?: boolean;
  anomaly_type?: string;
  recorded_sls_id?: string;
  recorded_sls_name?: string;
  actual_sls_id?: string;
  actual_sls_name?: string;
  actual_desa_name?: string;
  recorded_centroid_lng?: number;
  recorded_centroid_lat?: number;
  deviation_distance_meters?: number;
  [key: string]: unknown;
}

export interface SlsFeatureProperties {
  idsls?: string | number | null;
  id_sls?: string | number | null;
  IDSLS?: string | number | null;
  idsls_str?: string | null;
  kode_sls?: string | number | null;
  iddesa?: string | null;
  id_desa?: string | null;
  idkec?: string | null;
  id_kec?: string | null;
  nmsls?: string | null;
  nama_sls?: string | null;
  sls_name?: string | null;
  sls_nama?: string | null;
  nmdesa?: string | null;
  desa?: string | null;
  nama_desa?: string | null;
  kelurahan?: string | null;
  nmkec?: string | null;
  kec?: string | null;
  kecamatan?: string | null;
  dusun?: string | null;
  nama_dusun?: string | null;
  jumlah_usaha?: number;
  count_usaha?: number;
  jumlah_usaha_digital?: number;
  count_usaha_digital?: number;
  jumlah_usaha_pertanian?: number;
  count_usaha_pertanian?: number;
  jumlah_keluarga?: number;
  count_rt?: number;
  total_bangunan?: number;
  count_bangunan?: number;
  jumlah_bangunan_lainnya?: number;
  sudah_terdata?: number;
  belum_terdata?: number;
  [key: string]: unknown;
}

export type SlsFeature = Feature<Geometry, SlsFeatureProperties>;
export type SlsGeoJson = FeatureCollection<Geometry, SlsFeatureProperties>;

export interface BoundaryFeatureProperties {
  idkec?: string | null;
  id_kec?: string | null;
  iddesa?: string | null;
  id_desa?: string | null;
  id?: string | null;
  nmkec?: string | null;
  nmdesa?: string | null;
  isAssigned?: boolean;
  [key: string]: unknown;
}

export type BoundaryFeature = Feature<Geometry, BoundaryFeatureProperties>;
export type BoundaryGeoJson = FeatureCollection<Geometry, BoundaryFeatureProperties>;

export type PointFeature = Feature<Point, SpatialRecord>;
export type PointFeatureCollection = FeatureCollection<Point, SpatialRecord>;

export type BuildingFeature = Feature<Geometry, SpatialRecord>;
export type BuildingFeatureCollection = FeatureCollection<Geometry, SpatialRecord>;

export interface WilayahDesaManifest {
  iddesa: string;
  nama?: string;
  nmdesa?: string;
  name?: string;
}

export interface WilayahKecamatanManifest {
  idkec: string;
  nama?: string;
  nmkec?: string;
  name?: string;
  desa?: WilayahDesaManifest[];
  count_usaha?: number;
  count_usaha_digital?: number;
  count_usaha_pertanian?: number;
  count_rt?: number;
  count_bangunan?: number;
}

export type WilayahManifest =
  | WilayahKecamatanManifest[]
  | {
      total_kecamatan?: number;
      kecamatan?: WilayahKecamatanManifest[];
    };

export interface AssignmentSummary {
  idkec: string | null;
  iddesa: string | null;
}

export interface SpatialDataResult {
  dataUsaha: SpatialRecord[];
  dataUsahaDigital: SpatialRecord[];
  dataUsahaPertanian: SpatialRecord[];
  dataRumahTangga: SpatialRecord[];
  dataBangunan: SpatialRecord[];
  dataBangunanLainnya: SpatialRecord[];
  dataSls: SlsGeoJson | null;
  dataKab: BoundaryGeoJson | null;
  dataDesa: BoundaryGeoJson | null;
  isLoading: boolean;
  error: string | null;
  wilayahManifest: WilayahManifest | null;
  isLoadingManifest: boolean;
  assignments: AssignmentSummary[];
  isLoadingAssignments: boolean;
}
