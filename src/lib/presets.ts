export type VarianceMode = 'unknown' | 'known';

export interface SimulatorConfig {
  routeLabel: string;
  mu: number;
  sigma: number;
  n: number;
  confidenceLevel: number; // e.g., 95 means 95%
  varianceMode: VarianceMode;
  slaTarget: number;
  onTimeThreshold: number;
  trials: number;
  compareWrongZ: boolean;
}

export const DEFAULT_CONFIG: SimulatorConfig = {
  routeLabel: 'Surabaya–Jakarta (Kurir Baru B)',
  mu: 48.0,
  sigma: 6.0,
  n: 10,
  confidenceLevel: 95,
  varianceMode: 'unknown',
  slaTarget: 48.0,
  onTimeThreshold: 54.0,
  trials: 100,
  compareWrongZ: false,
};

export interface PresetItem {
  id: string;
  label: string;
  shortDesc: string;
  patch: Partial<SimulatorConfig>;
}

export const QUICK_PRESETS: PresetItem[] = [
  {
    id: 'default-pilot',
    label: 'Pilot Default (n=10, σ Tidak Diketahui)',
    shortDesc: 'μ=48, σ=6, n=10, Distribusi t',
    patch: {
      routeLabel: 'Surabaya–Jakarta (Kurir Baru B)',
      mu: 48.0,
      sigma: 6.0,
      n: 10,
      confidenceLevel: 95,
      varianceMode: 'unknown',
      slaTarget: 48.0,
      onTimeThreshold: 54.0,
      trials: 100,
    },
  },
  {
    id: 'recommended-pilot',
    label: 'Pilot Rekomendasi (n=40, σ Tidak Diketahui)',
    shortDesc: 'μ=48, σ=6, n=40, Distribusi t',
    patch: {
      routeLabel: 'Surabaya–Jakarta (Pilot Skala Penuh Kurir B)',
      mu: 48.0,
      sigma: 6.0,
      n: 40,
      confidenceLevel: 95,
      varianceMode: 'unknown',
      slaTarget: 48.0,
      onTimeThreshold: 54.0,
    },
  },
  {
    id: 'established-courier-a',
    label: 'Kurir Lama A (n=36, σ Diketahui)',
    shortDesc: 'μ=48, σ=6, n=36, Distribusi Z',
    patch: {
      routeLabel: 'Surabaya–Jakarta (Kurir Lama A)',
      mu: 48.0,
      sigma: 6.0,
      n: 36,
      confidenceLevel: 95,
      varianceMode: 'known',
      slaTarget: 48.0,
      onTimeThreshold: 54.0,
      compareWrongZ: false,
    },
  },
  {
    id: 'erratic-courier',
    label: 'Kurir Tidak Stabil (σ=12, n=15)',
    shortDesc: 'μ=48, σ=12, n=15, Distribusi t',
    patch: {
      routeLabel: 'Surabaya–Jakarta (Kurir Tidak Stabil C)',
      mu: 48.0,
      sigma: 12.0,
      n: 15,
      confidenceLevel: 95,
      varianceMode: 'unknown',
      slaTarget: 48.0,
      onTimeThreshold: 54.0,
    },
  },
];

export const DEFAULT_RAW_SAMPLE =
  '45.2, 51.4, 47.8, 49.1, 53.6, 44.5, 48.0, 50.3, 46.7, 49.4';
