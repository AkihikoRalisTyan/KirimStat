import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEFAULT_RAW_SAMPLE, type VarianceMode } from '../lib/presets';
import {
  computeConfidenceInterval,
  computeSampleStats,
  generateDistributionCurve,
  parseRawData,
} from '../lib/stats';

interface Tab2CalculatorProps {
  defaultConfidence: number;
  defaultSla: number;
  defaultOnTime: number;
  defaultKnownSigma: number;
}

export function Tab2Calculator({
  defaultConfidence,
  defaultSla,
  defaultOnTime,
  defaultKnownSigma,
}: Tab2CalculatorProps) {
  const [rawText, setRawText] = useState<string>(DEFAULT_RAW_SAMPLE);
  const [confidenceLevel, setConfidenceLevel] = useState<number>(defaultConfidence);
  const [varianceMode, setVarianceMode] = useState<VarianceMode>('unknown');
  const [knownSigma, setKnownSigma] = useState<number>(defaultKnownSigma);
  const [slaTarget, setSlaTarget] = useState<number>(defaultSla);
  const [onTimeThreshold, setOnTimeThreshold] = useState<number>(defaultOnTime);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => parseRawData(rawText), [rawText]);
  const stats = useMemo(
    () => computeSampleStats(parsed.values, onTimeThreshold),
    [parsed.values, onTimeThreshold]
  );

  const validationError = useMemo(() => {
    if (parsed.values.length === 0) {
      return 'Masukkan minimal 2 angka waktu pengiriman (dalam jam) untuk menghitung pendugaan parameter.';
    }
    if (varianceMode === 'unknown' && parsed.values.length < 2) {
      return 'Ragam Tidak Diketahui (Distribusi t) memerlukan minimal n ≥ 2 data untuk menghitung Simpangan Baku Sampel S (Derajat Bebas v = n − 1).';
    }
    if (varianceMode === 'known' && (!Number.isFinite(knownSigma) || knownSigma <= 0)) {
      return 'Simpangan Baku Populasi (σ) yang diketahui harus lebih besar dari 0.';
    }
    return null;
  }, [parsed.values.length, varianceMode, knownSigma]);

  const ci = useMemo(() => {
    if (validationError) return null;
    return computeConfidenceInterval(
      stats,
      confidenceLevel,
      varianceMode,
      knownSigma
    );
  }, [validationError, stats, confidenceLevel, varianceMode, knownSigma]);

  const curveData = useMemo(() => {
    if (!ci) return [];
    return generateDistributionCurve(ci.criticalValue, ci.method, ci.df);
  }, [ci]);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const numericTokens: string[] = [];
      for (const line of lines) {
        const parts = line.split(/[,;\t\s]+/);
        for (const p of parts) {
          const trimmed = p.trim().replace(/^"|"$/g, '');
          if (trimmed && Number.isFinite(Number(trimmed))) {
            numericTokens.push(trimmed);
          }
        }
      }
      if (numericTokens.length > 0) {
        setRawText(numericTokens.join(', '));
      } else {
        setRawText(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const decision = useMemo(() => {
    if (!ci) return null;
    if (ci.upper <= slaTarget) {
      return {
        tone: 'emerald' as const,
        headline: `Secara Statistik Aman Menjanjikan Pengiriman ${slaTarget.toFixed(1)} Jam`,
        detail: `Dengan Tingkat Kepercayaan ${confidenceLevel}%, Rata-rata Populasi waktu kirim berada antara Batas Bawah ${ci.lower.toFixed(2)} jam hingga Batas Atas ${ci.upper.toFixed(2)} jam — seluruhnya berada pada atau di bawah janji SLA ${slaTarget.toFixed(1)} jam. Proporsi Tepat Waktu (p̂) sampel ini adalah ${(stats.onTimeProportion * 100).toFixed(1)}% (≤ ${onTimeThreshold} jam).`,
      };
    }
    if (ci.lower > slaTarget) {
      return {
        tone: 'rose' as const,
        headline: `Peringatan Pelanggaran SLA: Rata-rata Melebihi Janji ${slaTarget.toFixed(1)} Jam`,
        detail: `Bahkan Batas Bawah yang paling optimistis (${ci.lower.toFixed(2)} jam) sudah melebihi target SLA ${slaTarget.toFixed(1)} jam. Disarankan menaikkan janji checkout minimal ke ${Math.ceil(ci.upper)} jam atau mengevaluasi operasional kurir.`,
      };
    }
    return {
      tone: 'orange' as const,
      headline: `Hasil Perbatasan — Selang Kepercayaan Mengapit Target SLA ${slaTarget.toFixed(1)} Jam`,
      detail: `Selang Kepercayaan ${confidenceLevel}% [${ci.lower.toFixed(2)} jam, ${ci.upper.toFixed(2)} jam] (Margin Kesalahan ±${ci.marginOfError.toFixed(2)} jam) mencakup nilai di bawah maupun di atas ${slaTarget.toFixed(1)} jam. Tambah ukuran sampel untuk mempersempit Margin Kesalahan, atau janjikan ${Math.ceil(ci.upper)} jam secara konservatif.`,
    };
  }, [ci, slaTarget, confidenceLevel, stats.onTimeProportion, onTimeThreshold]);

  const alpha = (100 - confidenceLevel) / 100;
  const halfAlphaLabel = (alpha / 2).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* PANEL INPUT KIRI */}
      <section className="space-y-5 rounded-xl border border-[#E4E4E7] bg-white p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3">
          <div>
            <h2 className="text-base font-extrabold text-[#18181B]">
              Input Data Mentah Waktu Pengiriman
            </h2>
            <p className="text-xs text-[#71717A]">
              Tempel data sampel kurir atau data dari dosen (satuan jam)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setRawText(DEFAULT_RAW_SAMPLE);
              setUploadedFileName(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1.5 text-xs font-bold text-[#EA580C] transition hover:bg-[#F96B07] hover:text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Muat Contoh 10 Paket Default
          </button>
        </div>

        {/* Textarea + Unggah CSV */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#52525B]">
              Waktu Pengiriman (pisahkan dengan koma, spasi, atau baris baru)
            </label>
            <span className="font-mono text-xs font-semibold text-[#71717A] tabular-nums">
              {parsed.values.length} data valid
            </span>
          </div>
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Contoh: 45.2, 51.4, 47.8, 49.1, 53.6..."
            className="w-full rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3 font-mono text-sm text-[#18181B] focus:border-[#F96B07] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
          />

          {/* Unggah CSV */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#52525B] transition hover:border-[#FED7AA] hover:bg-[#FFF7ED] hover:text-[#EA580C]"
            >
              <Upload className="h-3.5 w-3.5 text-[#F96B07]" />
              Unggah File .CSV
            </button>
            {uploadedFileName && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#059669]">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Termuat: {uploadedFileName}
              </span>
            )}
          </div>

          {/* Peringatan token non-numerik */}
          {parsed.invalidTokens.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-2.5 text-xs text-[#18181B]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F96B07]" />
              <span>
                Mengabaikan {parsed.invalidTokens.length} teks non-numerik:{' '}
                <code className="rounded bg-white px-1 font-mono text-[#EA580C]">
                  {parsed.invalidTokens.slice(0, 6).join(', ')}
                  {parsed.invalidTokens.length > 6 ? '…' : ''}
                </code>
              </span>
            </div>
          )}
        </div>

        {/* Tingkat Kepercayaan */}
        <div className="space-y-2 border-t border-[#E4E4E7] pt-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#52525B]">
              Tingkat Kepercayaan (1 − α)
            </label>
            <span className="font-mono text-xs font-bold text-[#EA580C] tabular-nums">
              {confidenceLevel}% (α = {alpha.toFixed(2)})
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[90, 95, 99].map((cl) => (
              <button
                key={cl}
                type="button"
                onClick={() => setConfidenceLevel(cl)}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  confidenceLevel === cl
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
            value={confidenceLevel}
            onChange={(e) => setConfidenceLevel(parseInt(e.target.value, 10))}
            className="w-full"
          />
        </div>

        {/* Asumsi Ragam Populasi */}
        <div className="space-y-2.5 border-t border-[#E4E4E7] pt-3">
          <label className="text-xs font-semibold text-[#52525B]">
            Asumsi Ragam Populasi
          </label>
          <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setVarianceMode('unknown')}
              className={`rounded-lg px-2 py-2 text-xs font-bold transition ${
                varianceMode === 'unknown'
                  ? 'bg-[#F96B07] text-white'
                  : 'text-[#52525B] hover:bg-white hover:text-[#18181B]'
              }`}
            >
              Ragam Tidak Diketahui (Distribusi t)
            </button>
            <button
              type="button"
              onClick={() => setVarianceMode('known')}
              className={`rounded-lg px-2 py-2 text-xs font-bold transition ${
                varianceMode === 'known'
                  ? 'bg-[#F96B07] text-white'
                  : 'text-[#52525B] hover:bg-white hover:text-[#18181B]'
              }`}
            >
              Ragam Diketahui (Distribusi Z)
            </button>
          </div>

          {varianceMode === 'known' && (
            <div className="flex items-center justify-between rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2">
              <label className="text-xs font-semibold text-[#18181B]">
                Simpangan Baku Populasi (σ)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0.1}
                  max={100}
                  step={0.5}
                  value={knownSigma}
                  onChange={(e) => setKnownSigma(parseFloat(e.target.value))}
                  className="w-20 rounded-lg border border-[#FED7AA] bg-white px-2.5 py-1 text-right font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
                />
                <span className="text-xs text-[#52525B]">jam</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Target SLA & Batas Tepat Waktu */}
        <div className="grid grid-cols-2 gap-3 border-t border-[#E4E4E7] pt-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#52525B]">
              Target SLA Checkout
            </label>
            <div className="relative">
              <input
                type="number"
                step={0.5}
                value={slaTarget}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v)) setSlaTarget(v);
                }}
                className="w-full rounded-lg border border-[#E4E4E7] px-3 py-1.5 pr-10 font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
              />
              <span className="pointer-events-none absolute right-3 top-1.5 text-xs text-[#71717A]">
                jam
              </span>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#52525B]">
              Batas Tepat Waktu (p̂)
            </label>
            <div className="relative">
              <input
                type="number"
                step={0.5}
                value={onTimeThreshold}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (Number.isFinite(v)) setOnTimeThreshold(v);
                }}
                className="w-full rounded-lg border border-[#E4E4E7] px-3 py-1.5 pr-10 font-mono text-xs font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
              />
              <span className="pointer-events-none absolute right-3 top-1.5 text-xs text-[#71717A]">
                jam
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* PANEL HASIL KANAN */}
      <div className="space-y-6 lg:col-span-7">
        {validationError || !ci ? (
          <div className="flex items-start gap-3 rounded-xl border border-[#E11D48]/30 bg-[#FFF1F2] p-6 text-[#18181B]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48]" />
            <div>
              <h3 className="text-sm font-extrabold text-[#E11D48]">
                Tidak Dapat Menghitung Selang Kepercayaan
              </h3>
              <p className="mt-1 text-sm text-[#52525B]">{validationError}</p>
            </div>
          </div>
        ) : (
          <>
            {/* 1. Ringkasan Penduga Titik */}
            <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
              <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-[#18181B]">
                1. Ringkasan Penduga Titik
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3">
                  <div className="text-[11px] font-semibold text-[#52525B]">
                    Ukuran Sampel (n)
                  </div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-[#18181B] tabular-nums">
                    {stats.n}
                  </div>
                </div>
                <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-3">
                  <div className="text-[11px] font-semibold text-[#EA580C]">
                    Rata-rata (X̄)
                  </div>
                  <div className="mt-1 whitespace-nowrap font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                    {stats.mean.toFixed(2)}{' '}
                    <span className="text-xs font-semibold text-[#71717A]">
                      jam
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3">
                  <div className="text-[11px] font-semibold text-[#52525B]">
                    Ragam (S²)
                  </div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                    {Number.isFinite(stats.varianceUnbiased)
                      ? stats.varianceUnbiased.toFixed(2)
                      : '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3">
                  <div className="text-[11px] font-semibold text-[#52525B]">
                    Simp. Baku (S)
                  </div>
                  <div className="mt-1 whitespace-nowrap font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                    {Number.isFinite(stats.stdDev) ? (
                      <>
                        {stats.stdDev.toFixed(2)}{' '}
                        <span className="text-xs font-semibold text-[#71717A]">
                          jam
                        </span>
                      </>
                    ) : (
                      '—'
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-3">
                  <div className="text-[11px] font-semibold text-[#52525B]">
                    Tepat Waktu (p̂)
                  </div>
                  <div className="mt-1 whitespace-nowrap font-mono text-xl font-extrabold text-[#059669] tabular-nums">
                    {(stats.onTimeProportion * 100).toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-[#71717A]">
                    {stats.onTimeCount}/{stats.n} ≤ {onTimeThreshold} jam
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Kartu Rumus Langkah demi Langkah */}
            <section className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#18181B]">
                  2. Langkah Perhitungan Pendugaan Selang (Distribusi {ci.method})
                </h3>
                <span className="rounded-full bg-[#F96B07] px-3 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                  {ci.critLabel}
                </span>
              </div>

              <div className="space-y-3 rounded-xl border border-[#FED7AA] bg-white p-4 font-mono text-xs text-[#18181B] sm:text-sm">
                <div className="flex flex-wrap items-baseline gap-2 border-b border-[#E4E4E7] pb-2">
                  <span className="font-sans text-xs font-bold uppercase text-[#71717A]">
                    Rumus:
                  </span>
                  {ci.method === 't' ? (
                    <span className="font-bold text-[#EA580C]">
                      SK = X̄ ± t<sub>α/2, v</sub> × (S / √n)
                    </span>
                  ) : (
                    <span className="font-bold text-[#EA580C]">
                      SK = X̄ ± Z<sub>α/2</sub> × (σ / √n)
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-2 border-b border-[#E4E4E7] pb-2 tabular-nums">
                  <span className="font-sans text-xs font-bold uppercase text-[#71717A]">
                    Substitusi:
                  </span>
                  <span>
                    {stats.mean.toFixed(2)} ± {ci.criticalValue.toFixed(3)} × (
                    {(ci.method === 't' ? stats.stdDev : knownSigma).toFixed(2)}{' '}
                    / √{stats.n})
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-2 border-b border-[#E4E4E7] pb-2 tabular-nums">
                  <span className="font-sans text-xs font-bold uppercase text-[#71717A]">
                    Margin Kesalahan:
                  </span>
                  <span>
                    {stats.mean.toFixed(2)} ± {ci.criticalValue.toFixed(3)} ×{' '}
                    {ci.standardError.toFixed(3)} = {stats.mean.toFixed(2)} ±{' '}
                    <strong className="text-[#EA580C]">
                      {ci.marginOfError.toFixed(2)} jam
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="font-sans text-xs font-bold uppercase text-[#52525B]">
                    Selang Kepercayaan {confidenceLevel}% [Batas Bawah, Batas
                    Atas]:
                  </span>
                  <span className="rounded-lg bg-[#F96B07] px-3.5 py-1.5 text-base font-extrabold text-white tabular-nums">
                    [{ci.lower.toFixed(2)} jam, {ci.upper.toFixed(2)} jam]
                  </span>
                </div>
              </div>
            </section>

            {/* 3. Visualisasi Kurva Distribusi */}
            <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#18181B]">
                    3.{' '}
                    {ci.method === 't'
                      ? `Kurva Distribusi t (Derajat Bebas v = ${ci.df})`
                      : 'Kurva Distribusi Normal Baku (Z)'}
                  </h3>
                  <p className="text-xs text-[#71717A]">
                    Wilayah kepercayaan tengah {confidenceLevel}% vs. dua ekor
                    penolakan (α/2 = {halfAlphaLabel} per sisi)
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-[#059669]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
                    Wilayah 1 − α ({confidenceLevel}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#E11D48]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#E11D48]" />
                    Ekor α/2 ({halfAlphaLabel})
                  </span>
                </div>
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={curveData}
                    margin={{ top: 18, right: 16, left: 0, bottom: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                    <XAxis
                      dataKey="x"
                      type="number"
                      domain={['dataMin', 'dataMax']}
                      tick={{ fontSize: 11, fill: '#71717A' }}
                      tickFormatter={(v) => Number(v).toFixed(1)}
                    />
                    <YAxis hide domain={[0, 'dataMax']} />
                    <Tooltip
                      formatter={(val, name) => {
                        if (val === null || val === undefined)
                          return [null, null];
                        const label =
                          name === 'middlePdf'
                            ? 'Kepadatan Wilayah Kepercayaan'
                            : 'Kepadatan Ekor Penolakan';
                        return [Number(val).toFixed(4), label];
                      }}
                      labelFormatter={(x) =>
                        `${ci.method} = ${Number(x).toFixed(2)}`
                      }
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E4E4E7',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="middlePdf"
                      stroke="#059669"
                      strokeWidth={2}
                      fill="#059669"
                      fillOpacity={0.18}
                      isAnimationActive={false}
                      connectNulls={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="leftTailPdf"
                      stroke="#E11D48"
                      strokeWidth={2}
                      fill="#E11D48"
                      fillOpacity={0.35}
                      isAnimationActive={false}
                      connectNulls={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="rightTailPdf"
                      stroke="#E11D48"
                      strokeWidth={2}
                      fill="#E11D48"
                      fillOpacity={0.35}
                      isAnimationActive={false}
                      connectNulls={false}
                    />
                    <ReferenceLine
                      x={0}
                      stroke="#71717A"
                      strokeDasharray="3 3"
                      label={{
                        value: '0',
                        position: 'top',
                        fill: '#52525B',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                    <ReferenceLine
                      x={Number((-ci.criticalValue).toFixed(3))}
                      stroke="#E11D48"
                      strokeWidth={1.8}
                      label={{
                        value: `−${ci.criticalValue.toFixed(3)}`,
                        position: 'top',
                        fill: '#E11D48',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                    <ReferenceLine
                      x={Number(ci.criticalValue.toFixed(3))}
                      stroke="#E11D48"
                      strokeWidth={1.8}
                      label={{
                        value: `+${ci.criticalValue.toFixed(3)}`,
                        position: 'top',
                        fill: '#E11D48',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* 4. Ringkasan Keputusan Logistik */}
            {decision && (
              <section
                className={`flex items-start gap-3.5 rounded-xl border p-5 ${
                  decision.tone === 'emerald'
                    ? 'border-[#059669]/30 bg-[#ECFDF5] text-[#18181B]'
                    : decision.tone === 'rose'
                      ? 'border-[#E11D48]/30 bg-[#FFF1F2] text-[#18181B]'
                      : 'border-[#FED7AA] bg-[#FFF7ED] text-[#18181B]'
                }`}
              >
                {decision.tone === 'emerald' ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
                ) : decision.tone === 'rose' ? (
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D48]" />
                ) : (
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#F96B07]" />
                )}
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#71717A]">
                    4. Ringkasan Keputusan Logistik
                  </div>
                  <h3 className="mt-0.5 text-base font-extrabold text-[#18181B]">
                    {decision.headline}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#52525B]">
                    {decision.detail}
                  </p>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
