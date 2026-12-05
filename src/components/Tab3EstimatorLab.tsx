import { useEffect, useState } from 'react';
import { CheckCircle2, Play, Scale, Sparkles, TrendingDown } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { runGoodEstimatorLab, type GoodEstimatorLabResult } from '../lib/stats';

interface Tab3EstimatorLabProps {
  mu: number;
  sigma: number;
}

export function Tab3EstimatorLab({ mu, sigma }: Tab3EstimatorLabProps) {
  const [labN, setLabN] = useState<number>(10);
  const [labTrials, setLabTrials] = useState<number>(3000);
  const [result, setResult] = useState<GoodEstimatorLabResult>(() =>
    runGoodEstimatorLab(mu, sigma, 10, 3000)
  );

  useEffect(() => {
    setResult(runGoodEstimatorLab(mu, sigma, labN, labTrials));
  }, [mu, sigma]);

  const handleRun = () => {
    setResult(runGoodEstimatorLab(mu, sigma, labN, labTrials));
  };

  const unbiasedBarData = [
    {
      name: 'Ragam Populasi (σ²)',
      value: Number(result.trueVariance.toFixed(2)),
      fill: '#18181B',
    },
    {
      name: 'Tidak Bias S² (÷ n−1)',
      value: Number(result.unbiasedness.meanS2Unbiased.toFixed(2)),
      fill: '#F96B07',
    },
    {
      name: 'Bias (÷ n)',
      value: Number(result.unbiasedness.meanS2Biased.toFixed(2)),
      fill: '#475569',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Kontrol Lab */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4E4E7] bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#F96B07]" />
            <h2 className="text-lg font-extrabold text-[#18181B]">
              Lab Kriteria Penduga yang Baik: Pembuktian Empiris
            </h2>
          </div>
          <p className="mt-1 text-sm text-[#52525B]">
            Menggunakan parameter populasi aktif{' '}
            <strong className="font-mono text-[#18181B] tabular-nums">
              μ = {mu.toFixed(1)} jam, σ = {sigma.toFixed(1)} jam (σ² ={' '}
              {(sigma * sigma).toFixed(1)})
            </strong>{' '}
            dari Tab 1 pada{' '}
            <strong className="font-mono text-[#18181B] tabular-nums">
              {result.trials.toLocaleString('id-ID')}
            </strong>{' '}
            percobaan Monte Carlo.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#52525B]">
              Ukuran Sampel (n)
            </label>
            <input
              type="number"
              min={2}
              max={100}
              value={labN}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (Number.isFinite(v)) setLabN(Math.max(2, Math.min(100, v)));
              }}
              className="w-20 rounded-lg border border-[#E4E4E7] px-2.5 py-1.5 font-mono text-sm font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#52525B]">
              Percobaan
            </label>
            <input
              type="number"
              min={500}
              max={10000}
              step={500}
              value={labTrials}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (Number.isFinite(v))
                  setLabTrials(Math.max(500, Math.min(10000, v)));
              }}
              className="w-24 rounded-lg border border-[#E4E4E7] px-2.5 py-1.5 font-mono text-sm font-bold text-[#18181B] tabular-nums focus:border-[#F96B07] focus:outline-none focus:ring-2 focus:ring-[#F96B07]/20"
            />
          </div>
          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F96B07] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#EA580C] active:scale-[0.98]"
          >
            <Play className="h-4 w-4" />
            Jalankan Simulasi Lab
          </button>
        </div>
      </section>

      {/* Grid 3 Kriteria */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* KRITERIA 1: Tidak Bias */}
        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <span className="rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-xs font-bold text-[#EA580C]">
                Kriteria 1 • Tidak Bias
              </span>
              <h3 className="mt-1 text-base font-extrabold text-[#18181B]">
                E(θ̂) = θ — Mengapa Koreksi Bessel (n − 1) Penting
              </h3>
              <p className="mt-0.5 text-xs text-[#52525B]">
                Membagi dengan n−1 menghasilkan rata-rata tepat di σ²; membagi
                dengan n secara sistematis meremehkan ragam sebesar faktor
                (n−1)/n = {((result.n - 1) / result.n).toFixed(2)}.
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" />
          </div>

          <div className="mb-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#52525B]">
                Ragam Populasi σ²
              </div>
              <div className="mt-0.5 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                {result.trueVariance.toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#EA580C]">
                Rata² S² (÷ n−1)
              </div>
              <div className="mt-0.5 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                {result.unbiasedness.meanS2Unbiased.toFixed(2)}
              </div>
              <div className="font-mono text-[10px] text-[#059669] tabular-nums">
                Bias: {result.unbiasedness.biasUnbiased >= 0 ? '+' : ''}
                {result.unbiasedness.biasUnbiased.toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#475569]">
                Rata² Ragam (÷ n)
              </div>
              <div className="mt-0.5 font-mono text-xl font-extrabold text-[#475569] tabular-nums">
                {result.unbiasedness.meanS2Biased.toFixed(2)}
              </div>
              <div className="font-mono text-[10px] text-[#E11D48] tabular-nums">
                Bias: {result.unbiasedness.biasBiased.toFixed(2)}
              </div>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={unbiasedBarData}
                margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#52525B', fontWeight: 600 }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#71717A' }} />
                <Tooltip
                  formatter={(v) => [Number(v).toFixed(2), 'Rata-rata Ragam']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E4E4E7',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={result.trueVariance}
                  stroke="#18181B"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={72}>
                  {unbiasedBarData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* KRITERIA 2: Efisien */}
        <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <span className="rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-xs font-bold text-[#EA580C]">
                Kriteria 2 • Efisien
              </span>
              <h3 className="mt-1 text-base font-extrabold text-[#18181B]">
                V(X̄) / V(Median) &lt; 1 — Rata-rata Sampel Lebih Rapat
              </h3>
              <p className="mt-0.5 text-xs text-[#52525B]">
                Baik Rata-rata Sampel (X̄) maupun Median sama-sama Tidak Bias
                untuk μ, namun X̄ memiliki ragam sampling lebih kecil (rasio
                teoretis ≈ 2/π ≈ 0,637 untuk n besar).
              </p>
            </div>
            <Scale className="h-5 w-5 shrink-0 text-[#F96B07]" />
          </div>

          <div className="mb-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#EA580C]">
                V(Rata-rata X̄)
              </div>
              <div className="mt-0.5 font-mono text-xl font-extrabold text-[#18181B] tabular-nums">
                {result.efficiency.varMean.toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#475569]">
                V(Median Sampel)
              </div>
              <div className="mt-0.5 font-mono text-xl font-extrabold text-[#475569] tabular-nums">
                {result.efficiency.varMedian.toFixed(2)}
              </div>
            </div>
            <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] p-2.5">
              <div className="text-[10px] font-bold uppercase text-[#059669]">
                Rasio Efisiensi
              </div>
              <div className="mt-0.5 font-mono text-xl font-extrabold text-[#059669] tabular-nums">
                {result.efficiency.efficiencyRatio.toFixed(3)}
              </div>
              <div className="text-[10px] font-semibold text-[#059669]">
                &lt; 1 (X̄ unggul)
              </div>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={result.efficiency.histogram}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                <XAxis
                  dataKey="binCenter"
                  tick={{ fontSize: 11, fill: '#71717A' }}
                  tickFormatter={(v) => `${v} jam`}
                />
                <YAxis hide />
                <Tooltip
                  formatter={(v, name) => [
                    Number(v).toFixed(4),
                    name === 'meanDensity'
                      ? 'Kepadatan Rata-rata Sampel (X̄)'
                      : 'Kepadatan Median Sampel',
                  ]}
                  labelFormatter={(l) => `Estimasi ≈ ${l} jam`}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E4E4E7',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                  formatter={(val) =>
                    val === 'meanDensity'
                      ? 'Rata-rata Sampel (X̄)'
                      : 'Median Sampel'
                  }
                />
                <Area
                  type="monotone"
                  dataKey="medianDensity"
                  stroke="#475569"
                  strokeWidth={2}
                  fill="#475569"
                  fillOpacity={0.18}
                />
                <Area
                  type="monotone"
                  dataKey="meanDensity"
                  stroke="#F96B07"
                  strokeWidth={2.5}
                  fill="#F96B07"
                  fillOpacity={0.25}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* KRITERIA 3: Konsisten (Lebar Penuh) */}
      <section className="rounded-xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="rounded-md border border-[#FED7AA] bg-[#FFF7ED] px-2 py-0.5 text-xs font-bold text-[#EA580C]">
              Kriteria 3 • Konsisten
            </span>
            <h3 className="mt-1 text-base font-extrabold text-[#18181B]">
              V(X̄) → 0 saat n → ∞ — Sampel Lebih Besar Makin Mendekati μ
            </h3>
            <p className="mt-0.5 text-xs text-[#52525B]">
              Ragam empiris Rata-rata Sampel (X̄) pada n ∈{' '}
              {'{5, 10, 30, 100, 300, 1000}'} dibandingkan dengan kurva teoretis
              σ² / n.
            </p>
          </div>
          <TrendingDown className="h-5 w-5 text-[#F96B07]" />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-64 w-full lg:col-span-8">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={result.consistency}
                margin={{ top: 12, right: 24, left: 10, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                <XAxis
                  dataKey="nLabel"
                  tick={{ fontSize: 12, fill: '#52525B', fontWeight: 600 }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#71717A' }}
                  label={{
                    value: 'Ragam dari X̄',
                    angle: -90,
                    position: 'insideLeft',
                    style: {
                      fontSize: 11,
                      fill: '#52525B',
                      fontWeight: 600,
                      textAnchor: 'middle',
                    },
                  }}
                />
                <Tooltip
                  formatter={(v, name) => [
                    Number(v).toFixed(4),
                    name === 'empiricalVar'
                      ? 'Ragam Empiris V(X̄)'
                      : 'Ragam Teoretis σ² / n',
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E4E4E7',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                  formatter={(v) =>
                    v === 'empiricalVar'
                      ? 'Ragam Empiris V(X̄)'
                      : 'Ragam Teoretis σ² / n'
                  }
                />
                <Line
                  type="monotone"
                  dataKey="theoreticalVar"
                  stroke="#18181B"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={{ r: 4, fill: '#18181B' }}
                />
                <Line
                  type="monotone"
                  dataKey="empiricalVar"
                  stroke="#F96B07"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#F96B07' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E4E4E7] lg:col-span-4">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F9FAFB] text-[11px] font-bold uppercase text-[#52525B]">
                <tr>
                  <th className="px-3 py-2.5">Sampel n</th>
                  <th className="px-3 py-2.5 text-right">Empiris V(X̄)</th>
                  <th className="px-3 py-2.5 text-right">Teoretis σ²/n</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] font-mono tabular-nums">
                {result.consistency.map((row) => (
                  <tr key={row.n} className="hover:bg-[#F9FAFB]">
                    <td className="whitespace-nowrap px-3 py-2 font-bold text-[#18181B]">
                      n = {row.n}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-[#EA580C]">
                      {row.empiricalVar.toFixed(3)}
                    </td>
                    <td className="px-3 py-2 text-right text-[#52525B]">
                      {row.theoreticalVar.toFixed(3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
