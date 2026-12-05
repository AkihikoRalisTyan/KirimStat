import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Dice5,
  Info,
  RefreshCw,
  ShieldAlert,
  Sliders,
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
import type { SimulatorConfig } from '../lib/presets';
import {
  computePrecisionCurve,
  computeRequiredSampleSize,
  expectedMarginOfError,
  type MonteCarloSummary,
  type MonteCarloTrial,
} from '../lib/stats';
import { CaterpillarPlot } from './CaterpillarPlot';

interface Tab1SimulatorProps {
  config: SimulatorConfig;
  onUpdateConfig: (patch: Partial<SimulatorConfig>) => void;
  simulation: MonteCarloSummary;
  spotlightPilot: MonteCarloTrial;
  onRerunAll: () => void;
  onDrawSinglePilot: () => void;
}

export function Tab1Simulator({
  config,
  onUpdateConfig,
  simulation,
  spotlightPilot,
  onRerunAll,
  onDrawSinglePilot,
}: Tab1SimulatorProps) {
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

  // Putusan Bisnis untuk Sorotan 1 Sampel Pilot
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
        title: 'Jangan Janjikan SLA Ini — Pengiriman Secara Statistik Lebih Lambat',
        body: `Bahkan Batas Bawah (${ci.lower.toFixed(2)} jam) melebihi janji checkout ${slaTarget.toFixed(1)} jam. Menjanjikan ${slaTarget.toFixed(1)} jam akan memicu keterlambatan pengiriman secara luas.`,
      };
    }

    if (isMisleadingLow && isTooWide) {
      return {
        tone: 'orange' as const,
        title: 'Jebakan Penduga Titik! X̄ Terlihat Cepat, Namun Risikonya Tinggi',
        body: `Sampel pilot ini menghasilkan X̄ = ${stats.mean.toFixed(2)} jam (di bawah SLA ${slaTarget.toFixed(1)} jam), yang sekilas tampak meyakinkan. Namun, Selang Kepercayaan ${config.confidenceLevel}% melebar hingga Batas Atas ${ci.upper.toFixed(2)} jam (±${ci.marginOfError.toFixed(2)} jam) — terlalu tidak pasti untuk janji checkout.${!hit ? ` Faktanya, sampel kurang beruntung ini meleset dari Rata-rata Populasi μ (${mu.toFixed(1)} jam)!` : ''}`,
      };
    }

    if (isTooWide) {
      return {
        tone: 'rose' as const,
        title: `Selang Terlalu Lebar (±${ci.marginOfError.toFixed(2)} jam) untuk Janji Checkout yang Andal`,
        body: `Dengan n = ${config.n} paket, rata-rata waktu kirim sebenarnya bisa berada di mana saja antara ${ci.lower.toFixed(2)} jam hingga ${ci.upper.toFixed(2)} jam. Perbesar ukuran sampel pilot (lihat Perencana Anggaran di bawah) sebelum menetapkan SLA ${slaTarget.toFixed(1)} jam.`,
      };
    }

    if (safelyBelowSla) {
      return {
        tone: 'emerald' as const,
        title: `Aman Menjanjikan Pengiriman ${slaTarget.toFixed(1)} Jam`,
        body: `Seluruh Selang Kepercayaan ${config.confidenceLevel}% [${ci.lower.toFixed(2)} jam, ${ci.upper.toFixed(2)} jam] berada pada atau di bawah target SLA ${slaTarget.toFixed(1)} jam dengan presisi ketat (±${ci.marginOfError.toFixed(2)} jam).`,
      };
    }

    return {
      tone: 'orange' as const,
      title: `Presisi Tinggi (±${ci.marginOfError.toFixed(2)} jam), Namun Tipis di Sekitar SLA ${slaTarget.toFixed(1)} Jam`,
      body: `Selang [${ci.lower.toFixed(2)} jam, ${ci.upper.toFixed(2)} jam] mengapit ketat target ${slaTarget.toFixed(1)} jam. Pertimbangkan margin aman (misalnya menjanjikan ${Math.ceil(ci.upper)} jam) demi kepuasan pelanggan.`,
    };
  }, [spotlightPilot, config]);

  // Koordinat strip visual untuk 1 Sampel Pilot
  const spotlightBar = useMemo(() => {
    const { ci, stats } = spotlightPilot;
    const lo = Math.min(ci.lower, config.mu, config.slaTarget) - 2;
    const hi = Math.max(ci.upper, config.mu, config.slaTarget) + 2;
    const span = Math.max(1, hi - lo);
    const pct = (v: number) => `${((v - lo) / span) * 100}%`;
    return {
      leftPct: pct(ci.lower),
      widthPct: `${((ci.upper - ci.lower) / span) * 100}%`,
      meanPct: pct(stats.mean),
      muPct: pct(config.mu),
      slaPct: pct(config.slaTarget),
      minLabel: lo.toFixed(1),
      maxLabel: hi.toFixed(1),
    };
  }, [spotlightPilot, config.mu, config.slaTarget]);

  const confidencePills = [90, 95, 99];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* PANEL KONTROL KIRI */}
      <aside className="lg:col-span-4 xl:col-span-3">
        <div className="sticky top-[136px] space-y-5 rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#F96B07]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#18181B]">
                Kontrol Simulasi
              </h2>
            </div>
            <span className="rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 font-mono text-xs font-semibold text-[#EA580C]">
              Langsung
            </span>
          </div>

          {/* Tombol Aksi Utama */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={onRerunAll}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F96B07] px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-[#EA580C] active:scale-[0.98]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Jalankan Ulang Semua Percobaan
            </button>
            <button
              type="button"
              onClick={onDrawSinglePilot}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2.5 text-xs font-bold text-[#EA580C] transition hover:bg-[#F96B07] hover:text-white active:scale-[0.98]"
            >
              <Dice5 className="h-3.5 w-3.5" />
              Ambil 1 Sampel Pilot Baru
            </button>
          </div>

          {/* Rata-rata Populasi μ */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#52525B]">
                Rata-rata Populasi (μ)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={10}
                  max={120}
                  step={0.5}
                  value={config.mu}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      onUpdateConfig({ mu: Math.min(120, Math.max(10, v)) });
                    }
                  }}
                  className="w-16 rounded-lg border border-[#E4E4E7] px-2 py-0.5 text-right font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
                />
                <span className="text-xs text-[#71717A]">jam</span>
              </div>
            </div>
            <input
              type="range"
              min={10}
              max={120}
              step={0.5}
              value={config.mu}
              onChange={(e) =>
                onUpdateConfig({ mu: parseFloat(e.target.value) })
              }
              className="w-full"
            />
          </div>

          {/* Simpangan Baku Populasi σ */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#52525B]">
                Simpangan Baku Populasi (σ){' '}
                <span className="font-normal text-[#71717A]">
                  (σ² = {(config.sigma * config.sigma).toFixed(1)})
                </span>
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  max={25}
                  step={0.5}
                  value={config.sigma}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      onUpdateConfig({ sigma: Math.min(25, Math.max(1, v)) });
                    }
                  }}
                  className="w-16 rounded-lg border border-[#E4E4E7] px-2 py-0.5 text-right font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
                />
                <span className="text-xs text-[#71717A]">jam</span>
              </div>
            </div>
            <input
              type="range"
              min={1}
              max={25}
              step={0.5}
              value={config.sigma}
              onChange={(e) =>
                onUpdateConfig({ sigma: parseFloat(e.target.value) })
              }
              className="w-full"
            />
          </div>

          {/* Ukuran Sampel Pilot n */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#52525B]">
                Ukuran Sampel Pilot (n)
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={3}
                  max={300}
                  step={1}
                  value={config.n}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (Number.isFinite(v)) {
                      onUpdateConfig({ n: Math.min(300, Math.max(3, v)) });
                    }
                  }}
                  className="w-16 rounded-lg border border-[#E4E4E7] px-2 py-0.5 text-right font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
                />
                <span className="text-xs text-[#71717A]">paket</span>
              </div>
            </div>
            <input
              type="range"
              min={3}
              max={300}
              step={1}
              value={config.n}
              onChange={(e) =>
                onUpdateConfig({ n: parseInt(e.target.value, 10) })
              }
              className="w-full"
            />
          </div>

          {/* Tingkat Kepercayaan */}
          <div className="space-y-2 border-t border-[#E4E4E7] pt-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#52525B]">
                Tingkat Kepercayaan (1 − α)
              </label>
              <span className="font-mono text-xs font-bold text-[#EA580C] tabular-nums">
                {config.confidenceLevel}% (α ={' '}
                {((100 - config.confidenceLevel) / 100).toFixed(2)})
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {confidencePills.map((cl) => (
                <button
                  key={cl}
                  type="button"
                  onClick={() => onUpdateConfig({ confidenceLevel: cl })}
                  className={`rounded-lg py-1.5 text-xs font-bold transition ${
                    config.confidenceLevel === cl
                      ? 'bg-[#F96B07] text-white'
                      : 'border border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#EA580C]'
                  }`}
                >
                  {cl}%
                </button>
              ))}
            </div>
            <input
              type="range"
              min={80}
              max={99}
              step={1}
              value={config.confidenceLevel}
              onChange={(e) =>
                onUpdateConfig({
                  confidenceLevel: parseInt(e.target.value, 10),
                })
              }
              className="w-full"
            />
          </div>

          {/* Status Ragam Populasi */}
          <div className="space-y-2 border-t border-[#E4E4E7] pt-3">
            <label className="text-xs font-semibold text-[#52525B]">
              Status Ragam Populasi
            </label>
            <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-1">
              <button
                type="button"
                onClick={() => onUpdateConfig({ varianceMode: 'unknown' })}
                className={`rounded-lg px-2.5 py-2 text-left text-xs font-bold transition ${
                  config.varianceMode === 'unknown'
                    ? 'bg-[#F96B07] text-white'
                    : 'text-[#52525B] hover:bg-white hover:text-[#18181B]'
                }`}
              >
                Ragam Tidak Diketahui (Distribusi t, v={config.n - 1})
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({
                    varianceMode: 'known',
                    compareWrongZ: false,
                  })
                }
                className={`rounded-lg px-2.5 py-2 text-left text-xs font-bold transition ${
                  config.varianceMode === 'known'
                    ? 'bg-[#F96B07] text-white'
                    : 'text-[#52525B] hover:bg-white hover:text-[#18181B]'
                }`}
              >
                Ragam Diketahui (Distribusi Z)
              </button>
            </div>

            {/* Checkbox Bandingkan dengan Selang Z (Salah Pakai) */}
            <label
              className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                config.varianceMode === 'unknown'
                  ? 'cursor-pointer border-[#FED7AA] bg-[#FFF7ED] text-[#18181B] hover:border-[#F96B07]'
                  : 'cursor-not-allowed border-[#E4E4E7] bg-[#F9FAFB] text-[#71717A]'
              }`}
            >
              <input
                type="checkbox"
                disabled={config.varianceMode !== 'unknown'}
                checked={
                  config.varianceMode === 'unknown' && config.compareWrongZ
                }
                onChange={(e) =>
                  onUpdateConfig({ compareWrongZ: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded accent-[#F96B07]"
              />
              <div>
                <span className="font-bold">
                  Bandingkan dengan Selang Z (Salah Pakai)
                </span>
                <p className="mt-0.5 text-[11px] leading-snug text-[#52525B]">
                  Memakai Z<sub>α/2</sub> bersama S pada sampel yang sama untuk
                  membuktikan penurunan cakupan.
                </p>
              </div>
            </label>
          </div>

          {/* Jumlah Percobaan Monte Carlo M */}
          <div className="space-y-1.5 border-t border-[#E4E4E7] pt-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#52525B]">
                Jumlah Percobaan Monte Carlo (M)
              </label>
              <span className="font-mono text-xs font-bold text-[#18181B] tabular-nums">
                {config.trials} percobaan
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={500}
              step={10}
              value={config.trials}
              onChange={(e) =>
                onUpdateConfig({ trials: parseInt(e.target.value, 10) })
              }
              className="w-full"
            />
          </div>

          {/* Input Target SLA & Batas Tepat Waktu */}
          <div className="grid grid-cols-2 gap-3 border-t border-[#E4E4E7] pt-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#52525B]">
                Target SLA Checkout
              </label>
              <div className="relative">
                <input
                  type="number"
                  step={0.5}
                  min={1}
                  max={200}
                  value={config.slaTarget}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) onUpdateConfig({ slaTarget: v });
                  }}
                  className="w-full rounded-lg border border-[#E4E4E7] px-2.5 py-1.5 pr-10 font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
                />
                <span className="pointer-events-none absolute right-2.5 top-1.5 text-xs text-[#71717A]">
                  jam
                </span>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#52525B]">
                Batas Tepat Waktu (p̂)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step={0.5}
                  min={1}
                  max={250}
                  value={config.onTimeThreshold}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v))
                      onUpdateConfig({ onTimeThreshold: v });
                  }}
                  className="w-full rounded-lg border border-[#E4E4E7] px-2.5 py-1.5 pr-10 font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
                />
                <span className="pointer-events-none absolute right-2.5 top-1.5 text-xs text-[#71717A]">
                  jam
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* KONTEN UTAMA KANAN */}
      <div className="space-y-6 lg:col-span-8 xl:col-span-9">
        {/* MODUL 1: Sorotan 1 Sampel Pilot */}
        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-xs font-bold text-[#EA580C]">
                  Modul 1
                </span>
                <h2 className="text-lg font-extrabold text-[#18181B]">
                  Sorotan 1 Sampel Pilot: “Jebakan Penduga Titik”
                </h2>
              </div>
              <p className="mt-1 text-sm text-[#52525B]">
                Satu simulasi pilot sebanyak{' '}
                <span className="font-semibold text-[#18181B]">
                  n = {config.n} paket
                </span>
                . Klik “Ambil 1 Sampel Pilot Baru” berulang kali untuk melihat
                Rata-rata Sampel (X̄) berubah-ubah sementara Rata-rata Populasi μ
                tetap di {config.mu.toFixed(1)} jam.
              </p>
            </div>
            <button
              type="button"
              onClick={onDrawSinglePilot}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F96B07] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#EA580C] active:scale-[0.98]"
            >
              <Dice5 className="h-4 w-4" />
              Ambil 1 Sampel Pilot Baru
            </button>
          </div>

          {/* Grid KPI */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#52525B]">
                Rata-rata Sampel (X̄)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                {spotlightPilot.stats.mean.toFixed(2)}
                <span className="ml-1 text-xs font-semibold text-[#71717A]">
                  jam
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                vs Populasi μ = {config.mu.toFixed(1)} jam
              </p>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#52525B]">
                Ragam Sampel (S²)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                {spotlightPilot.stats.varianceUnbiased.toFixed(1)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                Pembagi n−1 (σ² = {(config.sigma ** 2).toFixed(0)})
              </p>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#52525B]">
                Simpangan Baku (S)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                {spotlightPilot.stats.stdDev.toFixed(2)}
                <span className="ml-1 text-xs font-semibold text-[#71717A]">
                  jam
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                vs Populasi σ = {config.sigma.toFixed(1)} jam
              </p>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#52525B]">
                Proporsi Tepat Waktu (p̂)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                {(spotlightPilot.stats.onTimeProportion * 100).toFixed(0)}%
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A]">
                {spotlightPilot.stats.onTimeCount}/{config.n} ≤{' '}
                {config.onTimeThreshold} jam
              </p>
            </div>

            <div className="col-span-2 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#EA580C]">
                  Selang Kepercayaan {config.confidenceLevel}% (
                  {spotlightPilot.ci.method})
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    spotlightPilot.hit
                      ? 'bg-[#ECFDF5] text-[#059669]'
                      : 'bg-[#FFF1F2] text-[#E11D48]'
                  }`}
                >
                  {spotlightPilot.hit ? 'Kena μ' : 'Meleset'}
                </span>
              </div>
              <p className="mt-1 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                [{spotlightPilot.ci.lower.toFixed(2)} jam,{' '}
                {spotlightPilot.ci.upper.toFixed(2)} jam]
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-[#EA580C] tabular-nums">
                Margin Kesalahan: ± {spotlightPilot.ci.marginOfError.toFixed(2)}{' '}
                jam
              </p>
            </div>
          </div>

          {/* Strip Visual Selang 1 Sampel Pilot */}
          <div className="mt-4 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] px-4 py-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[#71717A]">
              <span className="tabular-nums">{spotlightBar.minLabel} jam</span>
              <span className="font-semibold text-[#52525B]">
                Selang Kepercayaan Pilot vs. Rata-rata Populasi μ (
                {config.mu.toFixed(1)} jam) & SLA ({config.slaTarget.toFixed(1)}{' '}
                jam)
              </span>
              <span className="tabular-nums">{spotlightBar.maxLabel} jam</span>
            </div>
            <div className="relative h-8 w-full rounded-lg bg-[#E4E4E7]/70">
              {/* Batang Selang */}
              <div
                className={`absolute top-2.5 h-3 rounded-full transition-all duration-300 ${
                  spotlightPilot.hit ? 'bg-[#059669]' : 'bg-[#E11D48]'
                }`}
                style={{
                  left: spotlightBar.leftPct,
                  width: spotlightBar.widthPct,
                }}
              />
              {/* Titik X-bar */}
              <div
                className="absolute top-1.5 h-5 w-5 -translate-x-1/2 rounded-full border-2 border-white bg-[#F96B07] transition-all duration-300"
                style={{ left: spotlightBar.meanPct }}
                title={`Rata-rata Sampel X̄ = ${spotlightPilot.stats.mean.toFixed(2)} jam`}
              />
              {/* Garis Rata-rata Populasi μ */}
              <div
                className="absolute bottom-0 top-0 w-0.5 -translate-x-1/2 bg-[#18181B]"
                style={{ left: spotlightBar.muPct }}
                title={`Rata-rata Populasi μ = ${config.mu.toFixed(1)} jam`}
              />
              {/* Garis Target SLA */}
              {Math.abs(config.slaTarget - config.mu) > 0.05 && (
                <div
                  className="absolute bottom-0 top-0 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-[#F96B07]"
                  style={{ left: spotlightBar.slaPct }}
                  title={`Target SLA = ${config.slaTarget.toFixed(1)} jam`}
                />
              )}
            </div>
          </div>

          {/* Banner Putusan Bisnis */}
          <div
            className={`mt-4 flex items-start gap-3 rounded-xl border p-4 ${
              verdict.tone === 'emerald'
                ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#18181B]'
                : verdict.tone === 'rose'
                  ? 'border-[#E11D48]/30 bg-[#FFF1F2] text-[#18181B]'
                  : 'border-[#FED7AA] bg-[#FFF7ED] text-[#18181B]'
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
              <p className="mt-0.5 text-xs leading-relaxed text-[#52525B] sm:text-sm">
                {verdict.body}
              </p>
            </div>
          </div>
        </section>

        {/* MODUL 2: Plot Caterpillar Monte Carlo */}
        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-xs font-bold text-[#EA580C]">
                  Modul 2
                </span>
                <h2 className="text-lg font-extrabold text-[#18181B]">
                  Plot Caterpillar Monte Carlo ({simulation.total} Percobaan
                  Ulang)
                </h2>
              </div>
              <p className="mt-1 text-sm text-[#52525B]">
                Arti sebenarnya dari “Tingkat Kepercayaan{' '}
                {config.confidenceLevel}%”: jika pilot {config.n} paket ini
                diulang {simulation.total} kali, sekitar{' '}
                {config.confidenceLevel}% selang kepercayaan akan mencakup
                Rata-rata Populasi μ = {config.mu.toFixed(1)} jam.
              </p>
            </div>
          </div>

          {/* Kartu Ringkasan KPI */}
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#52525B]">
                Tingkat Cakupan Empiris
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
                <span className="font-mono text-xs font-semibold text-[#52525B] tabular-nums">
                  ({simulation.hits}/{simulation.total})
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Target Tingkat Kepercayaan: {config.confidenceLevel}%
              </p>
            </div>

            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#52525B]">
                Rata-rata Margin Kesalahan & Lebar
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                  ± {simulation.avgMarginOfError.toFixed(2)} jam
                </span>
              </div>
              <p className="mt-0.5 font-mono text-xs text-[#71717A] tabular-nums">
                Rata-rata Lebar Selang: {simulation.avgWidth.toFixed(2)} jam
              </p>
            </div>

            <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#EA580C]">
                Nilai Kritis Aktif
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                {simulation.critLabel}
              </p>
              <p className="mt-0.5 text-xs text-[#52525B]">
                {config.varianceMode === 'unknown'
                  ? `Distribusi t Eksak (Derajat Bebas v = n − 1 = ${config.n - 1})`
                  : 'Distribusi Normal Baku Z Eksak (Ragam Diketahui)'}
              </p>
            </div>
          </div>

          {/* Banner Perbandingan Selang Z Salah Pakai */}
          {config.varianceMode === 'unknown' && config.compareWrongZ && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#F96B07]" />
                  <span className="text-sm font-extrabold text-[#18181B]">
                    Mengapa Sampel Kecil Wajib Memakai Distribusi t (Bukti
                    Under-Coverage)
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#52525B]">
                  Memakai Z<sub>α/2</sub> ={' '}
                  {simulation.zCriticalValue.toFixed(3)} alih-alih t ={' '}
                  {simulation.criticalValue.toFixed(3)} bersama S mempersempit
                  selang secara semu (±
                  {simulation.wrongZAvgMarginOfError.toFixed(2)} jam vs ±
                  {simulation.avgMarginOfError.toFixed(2)} jam), sehingga
                  cakupan turun di bawah {config.confidenceLevel}%. Garis
                  abu-abu gelap di bawah kena μ pada selang t, tetapi meleset
                  pada selang Z.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] px-3.5 py-2 text-center">
                  <div className="text-[10px] font-bold uppercase text-[#059669]">
                    Selang t (Benar)
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#059669] tabular-nums">
                    {simulation.empiricalCoverage.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-xl border border-[#E11D48]/30 bg-[#FFF1F2] px-3.5 py-2 text-center">
                  <div className="text-[10px] font-bold uppercase text-[#E11D48]">
                    Selang Z (Salah)
                  </div>
                  <div className="font-mono text-lg font-extrabold text-[#E11D48] tabular-nums">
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
        </section>

        {/* MODUL 3: Kurva Ukuran Sampel vs. Presisi */}
        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-xs font-bold text-[#EA580C]">
                  Modul 3
                </span>
                <h2 className="text-lg font-extrabold text-[#18181B]">
                  Kurva Ukuran Sampel vs. Presisi (Konsistensi & Perencana
                  Anggaran)
                </h2>
              </div>
              <p className="mt-1 text-sm text-[#52525B]">
                Efek 1/√n: lihat seberapa cepat Margin Kesalahan menyusut dari n
                = 10 ke n = 40, dan hitung jumlah minimum paket pilot untuk
                target presisi checkout Anda.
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
                      if (Number.isFinite(v) && v > 0) setTargetPrecision(v);
                    }}
                    className="w-20 rounded-lg border border-[#FED7AA] bg-white px-2.5 py-1 font-mono text-sm font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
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
                    style: { fontSize: 12, fill: '#52525B', fontWeight: 600 },
                  }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#71717A' }}
                  tickFormatter={(v) => `±${v} jam`}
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

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
            <span className="inline-flex items-center gap-1.5">
              <TrendingDown className="h-4 w-4 text-[#F96B07]" />
              Pilot saat ini{' '}
              <strong className="text-[#18181B]">n = {config.n} paket</strong>{' '}
              menghasilkan estimasi Margin Kesalahan{' '}
              <strong className="font-mono text-[#EA580C] tabular-nums">
                ±{currentExpectedME.toFixed(2)} jam
              </strong>
              .
            </span>
            <span className="text-[#71717A]">
              Titik hitam = Ukuran Pilot Saat Ini • Garis hijau putus-putus =
              Target Presisi
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
