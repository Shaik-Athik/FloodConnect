export const OFFLINE_VECTOR_BASEMAP_URL = '/offline-maps/east-godavari-vector.json';
export const OFFLINE_VECTOR_CACHE_NAME = 'floodconnect-offline-vector-basemap';
const LOCAL_BACKUP_KEY = 'fc_offline_vector_basemap_v1';

export interface VectorBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface VectorPolygonFeature {
  id: string;
  name: string;
  type?: string;
  coordinates: [number, number][];
}

export interface VectorLineFeature {
  id: string;
  name: string;
  tier?: 'national' | 'state' | 'local';
  coordinates: [number, number][];
}

export interface VectorLandmark {
  id: string;
  name: string;
  kind: 'barrage' | 'bridge' | 'station';
  lat: number;
  lng: number;
}

export interface VectorLocality {
  name: string;
  shortName: string;
  lat: number;
  lng: number;
  tier: 'primary' | 'town' | 'village';
}

export interface OfflineVectorDataset {
  version: string;
  id: string;
  district: string;
  attribution: string;
  bounds: VectorBounds;
  floodplainZones: VectorPolygonFeature[];
  waterPolygons: VectorPolygonFeature[];
  canals: VectorLineFeature[];
  roads: VectorLineFeature[];
  landmarks: VectorLandmark[];
  localities: VectorLocality[];
}

export type VectorLoadSource = 'workbox-cache' | 'network' | 'local-backup' | 'embedded-fallback';

export interface OfflineVectorLoadResult {
  dataset: OfflineVectorDataset;
  source: VectorLoadSource;
}

export const FALLBACK_VECTOR_DATASET: OfflineVectorDataset = {
  version: '1.0.0-fallback',
  id: 'east-godavari-offline-fallback',
  district: 'East Godavari, Andhra Pradesh',
  attribution: 'FloodConnect Open Vector Reference · East Godavari',
  bounds: {
    minLat: 16.70,
    maxLat: 17.30,
    minLng: 81.58,
    maxLng: 82.12,
  },
  floodplainZones: [],
  waterPolygons: [
    {
      id: 'godavari-mainstem',
      name: 'Godavari River',
      type: 'river',
      coordinates: [
        [17.30, 81.61],
        [17.17, 81.70],
        [17.01, 81.775],
        [16.938, 81.778],
        [16.92, 81.748],
        [16.995, 81.742],
        [17.16, 81.662],
        [17.30, 81.582],
      ],
    },
    {
      id: 'gautami-godavari',
      name: 'Gautami Godavari',
      type: 'distributary',
      coordinates: [
        [16.935, 81.778],
        [16.83, 81.855],
        [16.70, 81.955],
        [16.70, 81.922],
        [16.82, 81.83],
        [16.925, 81.76],
      ],
    },
    {
      id: 'vasishta-godavari',
      name: 'Vasishta Godavari',
      type: 'distributary',
      coordinates: [
        [16.932, 81.758],
        [16.81, 81.745],
        [16.70, 81.758],
        [16.70, 81.732],
        [16.81, 81.722],
        [16.925, 81.742],
      ],
    },
  ],
  canals: [],
  roads: [
    {
      id: 'nh-16',
      name: 'NH-16',
      tier: 'national',
      coordinates: [
        [16.975, 81.58],
        [17.018, 81.725],
        [17.042, 81.812],
        [17.079, 81.903],
        [17.145, 82.11],
      ],
    },
  ],
  landmarks: [
    {
      id: 'dowleswaram-barrage',
      name: 'Dowleswaram Barrage',
      kind: 'barrage',
      lat: 16.9355,
      lng: 81.766,
    },
  ],
  localities: [
    { name: 'Rajahmundry Urban', shortName: 'Rajahmundry', lat: 17.0005, lng: 81.804, tier: 'primary' },
    { name: 'Dowleswaram', shortName: 'Dowleswaram', lat: 16.9408, lng: 81.7785, tier: 'primary' },
    { name: 'Kovvur', shortName: 'Kovvur', lat: 17.0112, lng: 81.7276, tier: 'primary' },
    { name: 'Kadiam', shortName: 'Kadiam', lat: 16.9154, lng: 81.8251, tier: 'town' },
    { name: 'Korukonda', shortName: 'Korukonda', lat: 17.1724, lng: 81.8305, tier: 'town' },
    { name: 'Anaparthi', shortName: 'Anaparthi', lat: 16.9355, lng: 81.9462, tier: 'town' },
    { name: 'Nidadavole', shortName: 'Nidadavole', lat: 16.9041, lng: 81.6716, tier: 'town' },
    { name: 'Rajanagaram', shortName: 'Rajanagaram', lat: 17.0793, lng: 81.9032, tier: 'town' },
  ],
};

let memoryDataset: OfflineVectorLoadResult | null = null;

function isValidVectorDataset(value: unknown): value is OfflineVectorDataset {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<OfflineVectorDataset>;
  return Boolean(
    candidate.bounds &&
      Array.isArray(candidate.waterPolygons) &&
      Array.isArray(candidate.roads) &&
      Array.isArray(candidate.localities)
  );
}

function saveLocalBackup(dataset: OfflineVectorDataset) {
  try {
    localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(dataset));
  } catch {
    // Ignore storage quota issues
  }
}

function readLocalBackup(): OfflineVectorDataset | null {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidVectorDataset(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function readFromCacheStorage(): Promise<OfflineVectorDataset | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const specificCache = await window.caches.open(OFFLINE_VECTOR_CACHE_NAME);
    const exactMatch =
      (await specificCache.match(OFFLINE_VECTOR_BASEMAP_URL)) ||
      (await window.caches.match(OFFLINE_VECTOR_BASEMAP_URL));
    if (!exactMatch) return null;
    const json = await exactMatch.json();
    return isValidVectorDataset(json) ? json : null;
  } catch {
    return null;
  }
}

export async function prefetchOfflineVectorTiles(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const response = await fetch(OFFLINE_VECTOR_BASEMAP_URL);
    if (!response.ok) return false;
    const cloned = response.clone();
    const parsed = await response.json();
    if (!isValidVectorDataset(parsed)) return false;

    saveLocalBackup(parsed);
    if ('caches' in window) {
      const cache = await window.caches.open(OFFLINE_VECTOR_CACHE_NAME);
      await cache.put(OFFLINE_VECTOR_BASEMAP_URL, cloned);
    }
    memoryDataset = { dataset: parsed, source: 'workbox-cache' };
    return true;
  } catch {
    return false;
  }
}

export async function loadOfflineVectorDataset(): Promise<OfflineVectorLoadResult> {
  if (memoryDataset) return memoryDataset;

  const fromWorkbox = await readFromCacheStorage();
  if (fromWorkbox) {
    saveLocalBackup(fromWorkbox);
    memoryDataset = { dataset: fromWorkbox, source: 'workbox-cache' };
    return memoryDataset;
  }

  try {
    const response = await fetch(OFFLINE_VECTOR_BASEMAP_URL);
    if (response.ok) {
      const cloned = response.clone();
      const json = await response.json();
      if (isValidVectorDataset(json)) {
        saveLocalBackup(json);
        if (typeof window !== 'undefined' && 'caches' in window) {
          window.caches
            .open(OFFLINE_VECTOR_CACHE_NAME)
            .then((cache) => cache.put(OFFLINE_VECTOR_BASEMAP_URL, cloned))
            .catch(() => {});
        }
        memoryDataset = { dataset: json, source: 'network' };
        return memoryDataset;
      }
    }
  } catch {
    // Offline or network error: fall through to local backup
  }

  const fromLocal = readLocalBackup();
  if (fromLocal) {
    memoryDataset = { dataset: fromLocal, source: 'local-backup' };
    return memoryDataset;
  }

  return { dataset: FALLBACK_VECTOR_DATASET, source: 'embedded-fallback' };
}

// Web Mercator projection helpers for accurate East Godavari geometry
function mercatorY(latDeg: number): number {
  const rad = (latDeg * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

function inverseMercatorY(y: number): number {
  return ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;
}

export function latLngToSvgPoint(
  lat: number,
  lng: number,
  bounds: VectorBounds,
  width: number,
  height: number
): { x: number; y: number } {
  const minY = mercatorY(bounds.minLat);
  const maxY = mercatorY(bounds.maxLat);
  const nx = (lng - bounds.minLng) / (bounds.maxLng - bounds.minLng);
  const ny = (maxY - mercatorY(lat)) / (maxY - minY);
  return {
    x: nx * width,
    y: ny * height,
  };
}

export function svgPointToLatLng(
  x: number,
  y: number,
  bounds: VectorBounds,
  width: number,
  height: number
): { lat: number; lng: number } {
  const minY = mercatorY(bounds.minLat);
  const maxY = mercatorY(bounds.maxLat);
  const nx = Math.max(0, Math.min(1, x / width));
  const ny = Math.max(0, Math.min(1, y / height));
  const lng = bounds.minLng + nx * (bounds.maxLng - bounds.minLng);
  const mercY = maxY - ny * (maxY - minY);
  const lat = inverseMercatorY(mercY);
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}
