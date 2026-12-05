import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dice5,
  Info,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Target,
  TrendingDown,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  QUICK_PRESETS,
  type PresetItem,
  type SimulatorConfig,
} from '../lib/presets';
import {
  computePrecisionCurve,
  computeRequiredSampleSize,
  expectedMarginOfError,
  type MonteCarloSummary,
  type MonteCarloTrial,
} from '../lib/stats';
import { CaterpillarPlot } from './CaterpillarPlot';

type LearningStep = 1 | 2 | 3;

interface Tab1SimulatorProps {
  config: SimulatorConfig;
  activePresetId: string | null;
  onApplyPreset: (preset: PresetItem) => void;
  onUpdateConfig: (patch: Partial<SimulatorConfig>) => void;
  simulation: MonteCarloSummary;
  spotlightPilot: MonteCarloTrial;
  onRerunAll: () => void;
  onDrawSinglePilot: () => void;
}

export function Tab1Simulator({
  config,
  activePresetId,
  onApplyPreset,
  onUpdateConfig,
  simulation,
  spotlightPilot,
  onRerunAll,
  onDrawSinglePilot,
}: Tab1SimulatorProps) {
  const [activeStep, setActiveStep] = useState<LearningStep>(1);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [targetPrecision, setTargetPrecision] = useState<number>(2.0);

  const precisionCurve = useMemo(
    () =>
      computePrecisionCurve(
        config.sigma,
        config.confidenceLevel,
        config.varianceMode,
        config.n
      ),
    [config.sigma, config.confidenceLevel, config.varianceMode, config.n]
  );

  const currentExpectedME = useMemo(
    () =>
      expectedMarginOfError(
        config.n,
        config.sigma,
        config.confidenceLevel,
        config.varianceMode
      ),
    [config.n, config.sigma, config.confidenceLevel, config.varianceMode]
  );

  const requiredN = useMemo(
    () =>
      computeRequiredSampleSize(
        config.sigma,
        config.confidenceLevel,
        targetPrecision,
        config.varianceMode
      ),
    [config.sigma, config.confidenceLevel, targetPrecision, config.varianceMode]
  );

  const verdict = useMemo(() => {
    const { stats, ci, hit } = spotlightPilot;
    const { slaTarget, mu } = config;
    const isMisleadingLow = stats.mean < slaTarget && ci.upper > slaTarget + 1.5;
    const isTooWide = ci.marginOfError > 2.5;
    const clearlyExceedsSla = ci.lower > slaTarget;
    const safelyBelowSla = ci.upper <= slaTarget;

    if (clearlyExceedsSla) {
      return {
        tone: 'rose' as const,
        title: 'Pengiriman lebih lambat dari target SLA',
        body: `Batas bawah selang (${ci.lower.toFixed(2)} jam) sudah melewati target ${slaTarget.toFixed(1)} jam. Jika janji ini dipakai di checkout, banyak paket akan terlambat.`,
      };
    }

    if (isMisleadingLow && isTooWide) {
      return {
        tone: 'orange' as const,
        title: 'Rata-rata sampel terlihat cepat, tapi selangnya terlalu lebar',
        body: `Rata-rata X̄ = ${stats.mean.toFixed(2)} jam berada di bawah target ${slaTarget.toFixed(1)} jam, tetapi batas atasnya mencapai ${ci.upper.toFixed(2)} jam (±${ci.marginOfError.toFixed(2)} jam).${!hit ? ` Sampel ini juga meleset dari rata-rata populasi μ (${mu.toFixed(1)} jam).` : ''}`,
      };
    }

    if (isTooWide) {
      return {
        tone: 'rose' as const,
        title: `Rentang masih terlalu lebar (±${ci.marginOfError.toFixed(2)} jam)`,
        body: `Dengan n = ${config.n} paket, rata-rata waktu kirim asli berada di kisaran ${ci.lower.toFixed(2)} sampai ${ci.upper.toFixed(2)} jam. Tambah jumlah sampel di panel kiri atau cek Langkah 3.`,
      };
    }

    if (safelyBelowSla) {
      return {
        tone: 'emerald' as const,
        title: `Aman menjanjikan SLA ${slaTarget.toFixed(1)} jam`,
        body: `Seluruh selang [${ci.lower.toFixed(2)}, ${ci.upper.toFixed(2)} jam] berada di bawah target ${slaTarget.toFixed(1)} jam dengan margin kesalahan ±${ci.marginOfError.toFixed(2)} jam.`,
      };
    }

    return {
      tone: 'orange' as const,
      title: `Presisi cukup baik (±${ci.marginOfError.toFixed(2)} jam), tapi batas atas melewati SLA`,
      body: `Rata-rata asli diperkirakan antara ${ci.lower.toFixed(2)} dan ${ci.upper.toFixed(2)} jam. Anda bisa memberi kelonggaran target checkout sekitar ${(ci.upper + 1).toFixed(0)} jam.`,
    };
  }, [spotlightPilot, config]);

  const spotlightBar = useMemo(() => {
    const { ci, stats } = spotlightPilot;
    const minVal = Math.min(ci.lower, config.mu, config.slaTarget) - 2;
    const maxVal = Math.max(ci.upper, config.mu, config.slaTarget) + 2;
    const span = Math.max(1, maxVal - minVal);
    const pct = (v: number) => `${((v - minVal) / span) * 100}%`;
    return {
      leftPct: pct(ci.lower),
      widthPct: `${((ci.upper - ci.lower) / span) * 100}%`,
      meanPct: pct(stats.mean),
      muPct: pct(config.mu),
      slaPct: pct(config.slaTarget),
      minLabel: minVal.toFixed(1),
      maxLabel: maxVal.toFixed(1),
    };
  }, [spotlightPilot, config.mu, config.slaTarget]);

  const confidencePills = [90, 95, 99];

  const stepsMeta: Array<{
    step: LearningStep;
    title: string;
    subtitle: string;
  }> = [
    {
      step: 1,
      title: '1. Uji 1 Sampel Pilot',
      subtitle: 'Jebakan Penduga Titik',
    },
    {
      step: 2,
      title: '2. Simulasi 100×',
      subtitle: 'Plot Caterpillar',
    },
    {
      step: 3,
      title: '3. Hitung Ukuran Sampel',
      subtitle: 'Perencana Anggaran',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Studi Kasus & Preset Skenario (Ringkas, Tidak Sticky) */}
      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#EA580C]">
              <BookOpen className="h-3.5 w-3.5" />
              Studi Kasus: {config.routeLabel}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[#3F3F46]">
              Kita menguji kurir baru dengan sampel kecil{' '}
              <strong className="font-mono text-[#18181B]">
                n = {config.n} paket
              </strong>
              . Dapatkah kita percaya hasil uji coba ini untuk menjanjikan SLA{' '}
              <strong className="font-mono text-[#18181B]">
                {config.slaTarget.toFixed(0)} jam
              </strong>
              ? Ikuti 3 langkah di bawah untuk melihat jawabannya.
            </p>
          </div>

          {/* Preset Cepat */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
              <Sparkles className="h-3.5 w-3.5 text-[#F96B07]" />
              Skenario:
            </span>
            {QUICK_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  title={preset.shortDesc}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-[#F96B07] text-white'
                      : 'border border-[#E4E4E7] bg-[#F9FAFB] text-[#52525B] hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#EA580C]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Layout 2 Kolom: Panel Kontrol Kiri (Ringkas) + Konten Belajar Kanan (1 Modul per Langkah) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* PANEL KONTROL KIRI */}
        <aside className="lg:sticky lg:top-20 lg:col-span-4 xl:col-span-3">
          <div className="space-y-4 rounded-2xl border border-[#E4E4E7] bg-white p-5">
            <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[#F96B07]" />
                <h2 className="text-sm font-bold text-[#18181B]">
                  Pengaturan Utama
                </h2>
              </div>
              <span className="rounded-md bg-[#FFF7ED] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#EA580C]">
                {config.varianceMode === 'unknown' ? 'Uji t' : 'Uji Z'}
              </span>
            </div>

            {/* Ukuran Sampel n */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#3F3F46]">
                  Ukuran Sampel (n)
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={config.varianceMode === 'unknown' ? 2 : 1}
                    max={300}
                    value={config.n}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      const minN = config.varianceMode === 'unknown' ? 2 : 1;
                      if (Number.isFinite(v)) {
                        onUpdateConfig({ n: Math.min(300, Math.max(minN, v)) });
                      }
                    }}
                    className="w-16 rounded-lg border border-[#E4E4E7] px-2 py-0.5 text-right font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none"
                  />
                  <span className="text-xs text-[#71717A]">paket</span>
                </div>
              </div>
              <input
                type="range"
                min={config.varianceMode === 'unknown' ? 2 : 1}
                max={150}
                step={1}
                value={Math.min(150, config.n)}
                onChange={(e) =>
                  onUpdateConfig({ n: parseInt(e.target.value, 10) })
                }
                className="w-full accent-[#F96B07]"
              />
              <p className="text-[11px] text-[#71717A]">
                Geser ke kanan untuk melihat efek menambah jumlah paket uji coba.
              </p>
            </div>

            {/* Tingkat Kepercayaan */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#3F3F46]">
                  Tingkat Kepercayaan
                </label>
                <span className="font-mono text-xs font-bold text-[#EA580C]">
                  {config.confidenceLevel}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {confidencePills.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onUpdateConfig({ confidenceLevel: lvl })}
                    className={`rounded-lg py-1.5 font-mono text-xs font-bold transition ${
                      config.confidenceLevel === lvl
                        ? 'bg-[#F96B07] text-white'
                        : 'border border-[#E4E4E7] bg-[#F9FAFB] text-[#52525B] hover:border-[#FED7AA] hover:text-[#EA580C]'
                    }`}
                  >
                    {lvl}%
                  </button>
                ))}
              </div>
            </div>

            {/* Status Ragam Populasi */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#3F3F46]">
                Ragam Populasi (σ)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig({
                      varianceMode: 'unknown',
                      n: Math.max(2, config.n),
                    })
                  }
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                    config.varianceMode === 'unknown'
                      ? 'border-[#F96B07] bg-[#FFF7ED] text-[#EA580C]'
                      : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div>Tidak Diketahui</div>
                  <div className="text-[10px] font-normal opacity-80">
                    Distribusi t (v={Math.max(1, config.n - 1)})
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig({
                      varianceMode: 'known',
                      compareWrongZ: false,
                    })
                  }
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition ${
                    config.varianceMode === 'known'
                      ? 'border-[#F96B07] bg-[#FFF7ED] text-[#EA580C]'
                      : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div>Diketahui</div>
                  <div className="text-[10px] font-normal opacity-80">
                    Distribusi Z
                  </div>
                </button>
              </div>
            </div>

            {/* Toggle Bandingkan Salah Pakai Z (relevan saat σ tidak diketahui) */}
            {config.varianceMode === 'unknown' && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED]/70 p-3">
                <input
                  type="checkbox"
                  checked={config.compareWrongZ}
                  onChange={(e) =>
                    onUpdateConfig({ compareWrongZ: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded accent-[#F96B07]"
                />
                <span className="text-xs leading-snug text-[#3F3F46]">
                  <strong className="text-[#EA580C]">
                    Bandingkan jika salah pakai Z
                  </strong>
                  : lihat selang menjadi terlalu sempit di Langkah 2.
                </span>
              </label>
            )}

            {/* Pengaturan Lanjutan (Collapsible agar sidebar tetap pendek & rapi) */}
            <div className="border-t border-[#E4E4E7] pt-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-semibold text-[#52525B] hover:text-[#18181B]"
              >
                <span>Pengaturan Populasi & SLA (μ, σ, SLA)</span>
                {showAdvanced ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-3 space-y-3 border-t border-dashed border-[#E4E4E7] pt-3">
                  {/* μ */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52525B]">Rata-rata Asli (μ)</span>
                      <span className="font-mono font-bold text-[#18181B]">
                        {config.mu.toFixed(1)} jam
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={0.5}
                      value={config.mu}
                      onChange={(e) =>
                        onUpdateConfig({ mu: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#F96B07]"
                    />
                  </div>

                  {/* σ */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52525B]">
                        Simpangan Baku Asli (σ)
                      </span>
                      <span className="font-mono font-bold text-[#18181B]">
                        {config.sigma.toFixed(1)} jam
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={20}
                      step={0.5}
                      value={config.sigma}
                      onChange={(e) =>
                        onUpdateConfig({ sigma: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#F96B07]"
                    />
                  </div>

                  {/* SLA & Batas Tepat Waktu */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-[#52525B]">
                        Target SLA (jam)
                      </label>
                      <input
                        type="number"
                        step={0.5}
                        value={config.slaTarget}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v))
                            onUpdateConfig({ slaTarget: v });
                        }}
                        className="w-full rounded-lg border border-[#E4E4E7] px-2.5 py-1 font-mono text-xs font-bold text-[#18181B]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-[#52525B]">
                        Batas Tepat (jam)
                      </label>
                      <input
                        type="number"
                        step={0.5}
                        value={config.onTimeThreshold}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v))
                            onUpdateConfig({ onTimeThreshold: v });
                        }}
                        className="w-full rounded-lg border border-[#E4E4E7] px-2.5 py-1 font-mono text-xs font-bold text-[#18181B]"
                      />
                    </div>
                  </div>

                  {/* Jumlah Percobaan Monte Carlo */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#52525B]">
                        Jumlah Percobaan (Langkah 2)
                      </span>
                      <span className="font-mono font-bold text-[#18181B]">
                        {config.trials}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={200}
                      step={10}
                      value={config.trials}
                      onChange={(e) =>
                        onUpdateConfig({ trials: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-[#F96B07]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* KONTEN UTAMA KANAN — 1 LANGKAH FOKUS PER TAMPILAN */}
        <div className="space-y-5 lg:col-span-8 xl:col-span-9">
          {/* Step Switcher (Stepper Edukatif) */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {stepsMeta.map((item) => {
              const isActive = activeStep === item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveStep(item.step)}
                  className={`flex flex-col rounded-xl border px-4 py-3 text-left transition ${
                    isActive
                      ? 'border-[#F96B07] bg-[#FFF7ED] shadow-xs'
                      : 'border-[#E4E4E7] bg-white hover:border-[#FED7AA] hover:bg-[#FAFAFA]'
                  }`}
                >
                  <span
                    className={`text-sm font-extrabold ${
                      isActive ? 'text-[#EA580C]' : 'text-[#18181B]'
                    }`}
                  >
                    {item.title}
                  </span>
                  <span className="mt-0.5 text-xs text-[#71717A]">
                    {item.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ============================================================== */}
          {/* LANGKAH 1: 1 SAMPEL PILOT */}
          {/* ============================================================== */}
          {activeStep === 1 && (
            <section className="space-y-5 rounded-2xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4">
                <div className="max-w-xl">
                  <h2 className="text-lg font-extrabold text-[#18181B]">
                    Langkah 1: Apa yang Terjadi pada 1 Sampel Pilot?
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#52525B]">
                    Anda baru mengirim <strong>{config.n} paket</strong>. Tiap
                    kali sampel diambil, rata-ratanya (<strong>X̄</strong>)
                    berubah. Selang kepercayaan membantu melihat rentang
                    ketidakpastian dari sampel tersebut.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onDrawSinglePilot}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F96B07] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#EA580C] active:scale-[0.98]"
                >
                  <Dice5 className="h-4 w-4" />
                  Ambil 1 Sampel Baru
                </button>
              </div>

              {/* 3 Metrik Utama (Rapi, tidak penuh sesak) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4">
                  <p className="text-xs font-semibold text-[#52525B]">
                    Penduga Titik: Rata-rata Sampel (X̄)
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                    {spotlightPilot.stats.mean.toFixed(2)}{' '}
                    <span className="text-sm font-semibold text-[#71717A]">
                      jam
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#71717A]">
                    Nilai asli populasi: μ = {config.mu.toFixed(1)} jam
                  </p>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4">
                  <p className="text-xs font-semibold text-[#52525B]">
                    Sebaran & Ketepatan Sampel
                  </p>
                  <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                    S = {spotlightPilot.stats.stdDev.toFixed(2)}{' '}
                    <span className="text-sm font-semibold text-[#71717A]">
                      jam
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#71717A]">
                    Tepat waktu (≤{config.onTimeThreshold}j):{' '}
                    <strong className="text-[#18181B]">
                      {(spotlightPilot.stats.onTimeProportion * 100).toFixed(0)}%
                    </strong>{' '}
                    ({spotlightPilot.stats.onTimeCount}/{config.n})
                  </p>
                </div>

                <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#EA580C]">
                      Selang Kepercayaan {config.confidenceLevel}% (
                      {spotlightPilot.ci.method})
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        spotlightPilot.hit
                          ? 'bg-[#ECFDF5] text-[#059669]'
                          : 'bg-[#FFF1F2] text-[#E11D48]'
                      }`}
                    >
                      {spotlightPilot.hit ? 'Kena μ' : 'Meleset'}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                    [{spotlightPilot.ci.lower.toFixed(2)},{' '}
                    {spotlightPilot.ci.upper.toFixed(2)}] jam
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-[#EA580C] tabular-nums">
                    Margin Kesalahan: ± {spotlightPilot.ci.marginOfError.toFixed(2)}{' '}
                    jam
                  </p>
                </div>
              </div>

              {/* Visualisasi Strip Selang Kepercayaan */}
              <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
                  <span className="font-semibold text-[#18181B]">
                    Posisi Selang Kepercayaan vs. Nilai Asli (μ ={' '}
                    {config.mu.toFixed(1)} jam)
                  </span>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F96B07]" />
                      Rata-rata Sampel (X̄)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-3 w-0.5 bg-[#18181B]" />
                      Rata-rata Asli (μ)
                    </span>
                  </div>
                </div>
                <div className="relative h-9 w-full rounded-lg bg-[#E4E4E7]/70">
                  <div
                    className={`absolute top-3 h-3 rounded-full transition-all duration-300 ${
                      spotlightPilot.hit ? 'bg-[#059669]' : 'bg-[#E11D48]'
                    }`}
                    style={{
                      left: spotlightBar.leftPct,
                      width: spotlightBar.widthPct,
                    }}
                  />
                  <div
                    className="absolute top-2 h-5 w-5 -translate-x-1/2 rounded-full border-2 border-white bg-[#F96B07] transition-all duration-300"
                    style={{ left: spotlightBar.meanPct }}
                    title={`X̄ = ${spotlightPilot.stats.mean.toFixed(2)} jam`}
                  />
                  <div
                    className="absolute bottom-0 top-0 w-0.5 -translate-x-1/2 bg-[#18181B]"
                    style={{ left: spotlightBar.muPct }}
                    title={`μ = ${config.mu.toFixed(1)} jam`}
                  />
                  {Math.abs(config.slaTarget - config.mu) > 0.05 && (
                    <div
                      className="absolute bottom-0 top-0 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-[#F96B07]"
                      style={{ left: spotlightBar.slaPct }}
                      title={`SLA = ${config.slaTarget.toFixed(1)} jam`}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#71717A]">
                  <span>{spotlightBar.minLabel} jam</span>
                  <span>{spotlightBar.maxLabel} jam</span>
                </div>
              </div>

              {/* Putusan Bisnis */}
              <div
                className={`flex items-start gap-3 rounded-xl border p-4 ${
                  verdict.tone === 'emerald'
                    ? 'border-[#059669]/30 bg-[#ECFDF5]'
                    : verdict.tone === 'rose'
                      ? 'border-[#E11D48]/30 bg-[#FFF1F2]'
                      : 'border-[#FED7AA] bg-[#FFF7ED]'
                }`}
              >
                {verdict.tone === 'emerald' ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
                ) : verdict.tone === 'rose' ? (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48]" />
                ) : (
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#F96B07]" />
                )}
                <div>
                  <h3 className="text-sm font-extrabold text-[#18181B]">
                    {verdict.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#52525B]">
                    {verdict.body}
                  </p>
                </div>
              </div>

              {/* Footer Navigasi Langkah */}
              <div className="flex items-center justify-end border-t border-[#E4E4E7] pt-4">
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#3F3F46]"
                >
                  Lanjut ke Langkah 2: Simulasi 100×
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* LANGKAH 2: PLOT CATERPILLAR MONTE CARLO */}
          {/* ============================================================== */}
          {activeStep === 2 && (
            <section className="space-y-5 rounded-2xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4">
                <div className="max-w-xl">
                  <h2 className="text-lg font-extrabold text-[#18181B]">
                    Langkah 2: Arti Tingkat Kepercayaan {config.confidenceLevel}%
                    ({simulation.total} Percobaan)
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#52525B]">
                    Jika uji coba <strong>{config.n} paket</strong> diulang{' '}
                    <strong>{simulation.total} kali</strong>, garis hijau
                    menunjukkan selang yang berhasil menangkap rata-rata asli (μ ={' '}
                    {config.mu.toFixed(1)} jam), sedangkan garis merah meleset.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRerunAll}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F96B07] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#EA580C] active:scale-[0.98]"
                >
                  <RefreshCw className="h-4 w-4" />
                  Ulangi {simulation.total} Percobaan
                </button>
              </div>

              {/* 3 Ringkasan KPI */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4">
                  <p className="text-xs font-semibold text-[#52525B]">
                    Cakupan Empiris (Kena μ)
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span
                      className={`font-mono text-2xl font-extrabold tabular-nums ${
                        Math.abs(
                          simulation.empiricalCoverage - config.confidenceLevel
                        ) <= 5
                          ? 'text-[#059669]'
                          : 'text-[#E11D48]'
                      }`}
                    >
                      {simulation.empiricalCoverage.toFixed(1)}%
                    </span>
                    <span className="font-mono text-xs text-[#52525B]">
                      ({simulation.hits}/{simulation.total})
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Target teori: {config.confidenceLevel}%
                  </p>
                </div>

                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4">
                  <p className="text-xs font-semibold text-[#52525B]">
                    Rata-rata Margin Kesalahan
                  </p>
                  <p className="mt-1 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                    ± {simulation.avgMarginOfError.toFixed(2)} jam
                  </p>
                  <p className="mt-0.5 text-xs text-[#71717A]">
                    Lebar selang rata-rata: {simulation.avgWidth.toFixed(2)} jam
                  </p>
                </div>

                <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
                  <p className="text-xs font-semibold text-[#EA580C]">
                    Nilai Kritis Aktif
                  </p>
                  <p className="mt-1 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                    {simulation.critLabel}
                  </p>
                  <p className="mt-0.5 text-xs text-[#52525B]">
                    {config.varianceMode === 'unknown'
                      ? `Distribusi t (v = ${config.n - 1})`
                      : 'Distribusi Normal Z'}
                  </p>
                </div>
              </div>

              {/* Perbandingan Salah Pakai Z */}
              {config.varianceMode === 'unknown' && config.compareWrongZ && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
                  <div className="max-w-xl">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-[#F96B07]" />
                      <span className="text-sm font-extrabold text-[#18181B]">
                        Bukti: Mengapa Sampel Kecil Wajib Pakai Distribusi t
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                      Memakai Z ({simulation.zCriticalValue.toFixed(2)}) padahal
                      σ tidak diketahui membuat selang terlalu sempit (±
                      {simulation.wrongZAvgMarginOfError.toFixed(2)} jam vs ±
                      {simulation.avgMarginOfError.toFixed(2)} jam), sehingga
                      lebih banyak yang meleset.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] px-3 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase text-[#059669]">
                        Selang t (Benar)
                      </div>
                      <div className="font-mono text-base font-extrabold text-[#059669]">
                        {simulation.empiricalCoverage.toFixed(1)}%
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E11D48]/30 bg-[#FFF1F2] px-3 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase text-[#E11D48]">
                        Selang Z (Salah)
                      </div>
                      <div className="font-mono text-base font-extrabold text-[#E11D48]">
                        {simulation.wrongZCoverage.toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Plot Caterpillar */}
              <CaterpillarPlot
                trials={simulation.trials}
                mu={config.mu}
                slaTarget={config.slaTarget}
                compareWrongZ={
                  config.varianceMode === 'unknown' && config.compareWrongZ
                }
              />

              {/* Footer Navigasi */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-4">
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-4 py-2 text-sm font-semibold text-[#52525B] transition hover:bg-[#F9FAFB] hover:text-[#18181B]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Kembali ke Langkah 1
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#3F3F46]"
                >
                  Lanjut ke Langkah 3: Hitung Ukuran Sampel
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {/* ============================================================== */}
          {/* LANGKAH 3: KURVA UKURAN SAMPEL VS PRESISI */}
          {/* ============================================================== */}
          {activeStep === 3 && (
            <section className="space-y-5 rounded-2xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4">
                <div className="max-w-lg">
                  <h2 className="text-lg font-extrabold text-[#18181B]">
                    Langkah 3: Berapa Paket Uji Coba yang Dibutuhkan?
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#52525B]">
                    Semakin banyak sampel (<strong>n</strong>), semakin kecil
                    margin kesalahannya (mengikuti pola <strong>1/√n</strong>).
                    Tentukan target presisi yang Anda mau untuk melihat jumlah
                    paket minimal.
                  </p>
                </div>

                {/* Kalkulator Target Presisi */}
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-3">
                  <div>
                    <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#EA580C]">
                      <Target className="h-3.5 w-3.5 text-[#F96B07]" />
                      Target Presisi (± jam)
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="number"
                        min={0.2}
                        max={15}
                        step={0.1}
                        value={targetPrecision}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (Number.isFinite(v) && v > 0)
                            setTargetPrecision(v);
                        }}
                        className="w-20 rounded-lg border border-[#FED7AA] bg-white px-2.5 py-1 font-mono text-sm font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none"
                      />
                      <span className="text-xs font-semibold text-[#18181B]">
                        → Butuh{' '}
                        <span className="rounded-md bg-[#F96B07] px-2 py-0.5 font-mono text-sm font-extrabold text-white tabular-nums">
                          n ≥ {requiredN}
                        </span>{' '}
                        paket
                      </span>
                    </div>
                  </div>
                  {requiredN <= 300 && requiredN !== config.n && (
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ n: requiredN })}
                      className="rounded-lg border border-[#FED7AA] bg-white px-3 py-1.5 text-xs font-bold text-[#EA580C] transition hover:bg-[#F96B07] hover:text-white"
                    >
                      Terapkan n={requiredN}
                    </button>
                  )}
                </div>
              </div>

              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={precisionCurve}
                    margin={{ top: 14, right: 24, left: 16, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                    <XAxis
                      dataKey="n"
                      type="number"
                      domain={[5, 200]}
                      tick={{ fontSize: 12, fill: '#71717A' }}
                      label={{
                        value: 'Ukuran Sampel Pilot (n paket)',
                        position: 'insideBottom',
                        offset: -12,
                        style: {
                          fontSize: 12,
                          fill: '#52525B',
                          fontWeight: 600,
                        },
                      }}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#71717A' }}
                      tickFormatter={(v) => `±${v}j`}
                      label={{
                        value: 'Margin Kesalahan (± jam)',
                        angle: -90,
                        position: 'insideLeft',
                        offset: -4,
                        style: {
                          fontSize: 12,
                          fill: '#52525B',
                          fontWeight: 600,
                          textAnchor: 'middle',
                        },
                      }}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `± ${Number(value).toFixed(2)} jam`,
                        'Estimasi Margin Kesalahan',
                      ]}
                      labelFormatter={(label) =>
                        `Ukuran Sampel: n = ${label} paket`
                      }
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E4E4E7',
                        fontSize: '12px',
                      }}
                    />
                    <ReferenceLine
                      y={targetPrecision}
                      stroke="#059669"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      label={{
                        value: `Target ±${targetPrecision.toFixed(1)} jam`,
                        position: 'insideTopRight',
                        fill: '#059669',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="marginOfError"
                      stroke="#F96B07"
                      strokeWidth={3}
                      dot={false}
                      activeDot={{ r: 6, fill: '#F96B07' }}
                    />
                    {config.n >= 5 && config.n <= 200 && (
                      <ReferenceDot
                        x={config.n}
                        y={Number(currentExpectedME.toFixed(3))}
                        r={7}
                        fill="#18181B"
                        stroke="#FFFFFF"
                        strokeWidth={2.5}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] px-4 py-3 text-xs text-[#52525B]">
                <span className="inline-flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4 text-[#F96B07]" />
                  Saat ini{' '}
                  <strong className="text-[#18181B]">
                    n = {config.n} paket
                  </strong>{' '}
                  → estimasi Margin Kesalahan{' '}
                  <strong className="font-mono text-[#EA580C]">
                    ±{currentExpectedME.toFixed(2)} jam
                  </strong>
                  .
                </span>
                <span className="text-[#71717A]">
                  Titik hitam = Posisi n saat ini • Garis hijau = Target presisi
                </span>
              </div>

              {/* Footer Navigasi */}
              <div className="flex items-center justify-between border-t border-[#E4E4E7] pt-4">
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-4 py-2 text-sm font-semibold text-[#52525B] transition hover:bg-[#F9FAFB] hover:text-[#18181B]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Kembali ke Langkah 2
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-2 text-sm font-semibold text-[#EA580C] transition hover:bg-[#F96B07] hover:text-white"
                >
                  Ulangi dari Langkah 1
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
