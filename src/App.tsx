import { useCallback, useMemo, useState } from 'react';
import { Header, type TabId } from './components/Header';
import { Tab1Simulator } from './components/Tab1Simulator';
import { Tab2Calculator } from './components/Tab2Calculator';
import { Tab3EstimatorLab } from './components/Tab3EstimatorLab';
import {
  DEFAULT_CONFIG,
  type PresetItem,
  type SimulatorConfig,
} from './lib/presets';
import {
  computeConfidenceInterval,
  computeSampleStats,
  drawNormalSample,
  runMonteCarloSimulation,
  type MonteCarloTrial,
} from './lib/stats';

function createSinglePilot(config: SimulatorConfig, trialIndex = 1): MonteCarloTrial {
  const safeN =
    config.varianceMode === 'unknown'
      ? Math.max(2, config.n)
      : Math.max(1, config.n);
  const sample = drawNormalSample(config.mu, config.sigma, safeN);
  const stats = computeSampleStats(sample, config.onTimeThreshold);
  const ci = computeConfidenceInterval(
    stats,
    config.confidenceLevel,
    config.varianceMode,
    config.sigma
  )!;
  return {
    trialIndex,
    sample,
    stats,
    ci,
    hit: ci.lower <= config.mu && config.mu <= ci.upper,
  };
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('simulator');
  const [config, setConfig] = useState<SimulatorConfig>(DEFAULT_CONFIG);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    'default-pilot'
  );
  const [simSeed, setSimSeed] = useState<number>(0);
  const [customSpotlight, setCustomSpotlight] =
    useState<MonteCarloTrial | null>(null);

  const simulation = useMemo(() => {
    // simSeed forces a fresh Monte Carlo draw when "Jalankan Ulang Semua Percobaan" is clicked
    void simSeed;
    return runMonteCarloSimulation({
      mu: config.mu,
      sigma: config.sigma,
      n: config.n,
      confidenceLevel: config.confidenceLevel,
      varianceMode: config.varianceMode,
      onTimeThreshold: config.onTimeThreshold,
      numTrials: config.trials,
      compareWrongZ: config.compareWrongZ,
    });
  }, [
    simSeed,
    config.mu,
    config.sigma,
    config.n,
    config.confidenceLevel,
    config.varianceMode,
    config.onTimeThreshold,
    config.trials,
    config.compareWrongZ,
  ]);

  const spotlightPilot = customSpotlight ?? simulation.trials[0];

  const handleUpdateConfig = useCallback((patch: Partial<SimulatorConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setActivePresetId(null);
    setCustomSpotlight(null);
  }, []);

  const handleApplyPreset = useCallback((preset: PresetItem) => {
    setConfig((prev) => ({ ...prev, ...preset.patch }));
    setActivePresetId(preset.id);
    setCustomSpotlight(null);
  }, []);

  const handleResetDefault = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    setActivePresetId('default-pilot');
    setCustomSpotlight(null);
    setSimSeed((s) => s + 1);
  }, []);

  const handleRerunAll = useCallback(() => {
    setCustomSpotlight(null);
    setSimSeed((s) => s + 1);
  }, []);

  const handleDrawSinglePilot = useCallback(() => {
    setCustomSpotlight(createSinglePilot(config));
  }, [config]);

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#18181B]">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        config={config}
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
        onResetDefault={handleResetDefault}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Presentation Story Banner */}
        <div className="mb-6 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-5 py-3.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
            Studi Kasus Bisnis
          </p>
          <p className="mt-1 text-sm font-medium text-[#18181B] sm:text-base">
            “Kami sedang menguji coba kurir baru pada rute{' '}
            <span className="font-bold text-[#EA580C]">Surabaya–Jakarta</span>{' '}
            dengan anggaran terbatas. Dapatkah kita mempercayai uji coba kecil{' '}
            <span className="font-mono font-bold text-[#18181B] tabular-nums">
              {config.n} paket
            </span>{' '}
            untuk menjanjikan pengiriman{' '}
            <span className="font-mono font-bold text-[#18181B] tabular-nums">
              {config.slaTarget.toFixed(0)} jam
            </span>{' '}
            saat checkout, dan berapa banyak paket uji coba yang sebenarnya kita
            butuhkan?”
          </p>
        </div>

        {activeTab === 'simulator' && (
          <Tab1Simulator
            config={config}
            onUpdateConfig={handleUpdateConfig}
            simulation={simulation}
            spotlightPilot={spotlightPilot}
            onRerunAll={handleRerunAll}
            onDrawSinglePilot={handleDrawSinglePilot}
          />
        )}

        {activeTab === 'calculator' && (
          <Tab2Calculator
            defaultConfidence={config.confidenceLevel}
            defaultSla={config.slaTarget}
            defaultOnTime={config.onTimeThreshold}
            defaultKnownSigma={config.sigma}
          />
        )}

        {activeTab === 'lab' && (
          <Tab3EstimatorLab mu={config.mu} sigma={config.sigma} />
        )}
      </main>
    </div>
  );
}

export default App;
