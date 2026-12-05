import { useMemo, useState } from 'react';
import type { MonteCarloTrial } from '../lib/stats';

interface CaterpillarPlotProps {
  trials: MonteCarloTrial[];
  mu: number;
  slaTarget: number;
  compareWrongZ: boolean;
}

export function CaterpillarPlot({
  trials,
  mu,
  slaTarget,
  compareWrongZ,
}: CaterpillarPlotProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const { minX, maxX, ticks } = useMemo(() => {
    if (trials.length === 0) {
      return { minX: mu - 10, maxX: mu + 10, ticks: [mu - 10, mu, mu + 10] };
    }
    let lo = mu;
    let hi = mu;
    for (const t of trials) {
      if (t.ci.lower < lo) lo = t.ci.lower;
      if (t.ci.upper > hi) hi = t.ci.upper;
    }
    if (slaTarget < lo) lo = slaTarget;
    if (slaTarget > hi) hi = slaTarget;

    const span = Math.max(4, hi - lo);
    const pad = span * 0.08;
    const minVal = lo - pad;
    const maxVal = hi + pad;

    const tickCount = 6;
    const step = (maxVal - minVal) / tickCount;
    const tickVals: number[] = [];
    for (let i = 0; i <= tickCount; i++) {
      tickVals.push(minVal + i * step);
    }

    return { minX: minVal, maxX: maxVal, ticks: tickVals };
  }, [trials, mu, slaTarget]);

  const width = 820;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 36;
  const padBottom = 34;
  const plotWidth = width - padLeft - padRight;

  const rowHeight = trials.length <= 60 ? 7 : trials.length <= 150 ? 4.4 : 2.6;
  const plotHeight = Math.max(280, Math.min(640, trials.length * rowHeight));
  const totalHeight = padTop + plotHeight + padBottom;

  const scaleX = (val: number) =>
    padLeft + ((val - minX) / (maxX - minX)) * plotWidth;

  const scaleY = (idx: number) =>
    padTop + ((idx + 0.5) / Math.max(1, trials.length)) * plotHeight;

  const muX = scaleX(mu);
  const slaX = scaleX(slaTarget);
  const showSlaLine = Math.abs(slaTarget - mu) > 0.05;

  const hoveredTrial =
    hoveredIndex !== null ? trials[hoveredIndex] ?? null : null;

  return (
    <div className="relative">
      {/* Legend */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-2.5 w-5 rounded-full bg-[#059669]" />
            Kena μ (Mencakup Rata-rata Populasi)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-2.5 w-5 rounded-full bg-[#E11D48]" />
            Meleset (Gagal Mencakup μ)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#18181B]">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-[#18181B]" />
            Rata-rata Populasi μ ({mu.toFixed(1)} jam)
          </span>
          {compareWrongZ && (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
              <span className="h-2.5 w-5 rounded-full bg-[#475569]" />
              Kena di Selang t, Meleset di Selang Z
            </span>
          )}
        </div>
        <span className="text-[#71717A]">
          Arahkan kursor ke selang untuk detail
        </span>
      </div>

      {/* SVG Container */}
      <div className="relative overflow-hidden rounded-xl border border-[#E4E4E7] bg-[#F9FAFB]">
        <svg
          viewBox={`0 0 ${width} ${totalHeight}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Plot Caterpillar Selang Kepercayaan Monte Carlo"
        >
          {/* Vertical Grid Lines */}
          {ticks.map((tick, i) => {
            const x = scaleX(tick);
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={padTop + plotHeight}
                  stroke="#E4E4E7"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={padTop + plotHeight + 19}
                  textAnchor="middle"
                  className="fill-[#71717A] text-[11px] font-medium tabular-nums"
                >
                  {tick.toFixed(1)} jam
                </text>
              </g>
            );
          })}

          {/* Y-axis label */}
          <text
            x={15}
            y={padTop + plotHeight / 2}
            textAnchor="middle"
            transform={`rotate(-90 15 ${padTop + plotHeight / 2})`}
            className="fill-[#71717A] text-[11px] font-semibold"
          >
            Percobaan # (1 – {trials.length})
          </text>

          {/* Intervals */}
          {trials.map((t, idx) => {
            const y = scaleY(idx);
            const x1 = scaleX(t.ci.lower);
            const x2 = scaleX(t.ci.upper);
            const xm = scaleX(t.stats.mean);
            const isHovered = hoveredIndex === idx;

            const wrongZMissedOnly =
              compareWrongZ && t.hit && t.wrongZCi && !t.wrongZCi.hit;

            const strokeColor = wrongZMissedOnly
              ? '#475569'
              : t.hit
                ? '#059669'
                : '#E11D48';

            const strokeWidth = isHovered
              ? 3.2
              : trials.length <= 100
                ? 2
                : 1.3;

            return (
              <g
                key={t.trialIndex}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                <rect
                  x={padLeft}
                  y={y - Math.max(2.5, rowHeight / 2)}
                  width={plotWidth}
                  height={Math.max(5, rowHeight)}
                  fill={isHovered ? 'rgba(249, 107, 7, 0.08)' : 'transparent'}
                />
                <line
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={y}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  opacity={isHovered ? 1 : t.hit ? 0.85 : 1}
                />
                {compareWrongZ && t.wrongZCi && isHovered && (
                  <line
                    x1={scaleX(t.wrongZCi.lower)}
                    y1={y}
                    x2={scaleX(t.wrongZCi.upper)}
                    y2={y}
                    stroke="#18181B"
                    strokeWidth={1.6}
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  cx={xm}
                  cy={y}
                  r={isHovered ? 3.8 : trials.length <= 120 ? 2.1 : 1.4}
                  fill={isHovered ? '#F96B07' : strokeColor}
                />
              </g>
            );
          })}

          {/* SLA Reference Line (when distinct from True mu) */}
          {showSlaLine && (
            <g>
              <line
                x1={slaX}
                y1={padTop}
                x2={slaX}
                y2={padTop + plotHeight}
                stroke="#F96B07"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <text
                x={slaX}
                y={padTop - 8}
                textAnchor="middle"
                className="fill-[#EA580C] text-[10px] font-bold"
              >
                SLA {slaTarget.toFixed(1)} jam
              </text>
            </g>
          )}

          {/* True Population Mean Reference Line (Deep Charcoal #18181B) */}
          <g>
            <line
              x1={muX}
              y1={padTop - 4}
              x2={muX}
              y2={padTop + plotHeight}
              stroke="#18181B"
              strokeWidth={2.2}
              strokeDasharray="6 4"
            />
            <rect
              x={muX - 54}
              y={6}
              width={108}
              height={21}
              rx={6}
              fill="#18181B"
            />
            <text
              x={muX}
              y={20}
              textAnchor="middle"
              className="fill-white text-[11px] font-bold tabular-nums"
            >
              μ = {mu.toFixed(1)} jam
            </text>
          </g>
        </svg>

        {/* Floating Tooltip */}
        {hoveredTrial && (
          <div className="pointer-events-none absolute right-3 top-3 z-10 w-72 rounded-xl border border-[#E4E4E7] bg-white/95 p-3.5 text-xs shadow-sm backdrop-blur">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-bold text-[#18181B]">
                Percobaan #{hoveredTrial.trialIndex}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  hoveredTrial.hit
                    ? 'bg-[#ECFDF5] text-[#059669]'
                    : 'bg-[#FFF1F2] text-[#E11D48]'
                }`}
              >
                {hoveredTrial.hit ? 'Kena μ' : 'Meleset'}
              </span>
            </div>
            <div className="space-y-1 font-mono text-[11px] text-[#52525B] tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#71717A]">Rata-rata Sampel (X̄):</span>
                <span className="font-semibold text-[#18181B]">
                  {hoveredTrial.stats.mean.toFixed(2)} jam
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A]">Simpangan Baku (S):</span>
                <span className="font-semibold text-[#18181B]">
                  {hoveredTrial.stats.stdDev.toFixed(2)} jam
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A]">
                  Selang {hoveredTrial.ci.method}:
                </span>
                <span className="font-semibold text-[#18181B]">
                  [{hoveredTrial.ci.lower.toFixed(2)},{' '}
                  {hoveredTrial.ci.upper.toFixed(2)}]
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#71717A]">Margin Kesalahan:</span>
                <span className="font-semibold text-[#18181B]">
                  ± {hoveredTrial.ci.marginOfError.toFixed(2)} jam
                </span>
              </div>
              {compareWrongZ && hoveredTrial.wrongZCi && (
                <div className="mt-1.5 border-t border-[#E4E4E7] pt-1.5">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#475569]">
                      Selang Z (Salah):
                    </span>
                    <span
                      className={
                        hoveredTrial.wrongZCi.hit
                          ? 'font-semibold text-[#059669]'
                          : 'font-bold text-[#E11D48]'
                      }
                    >
                      [{hoveredTrial.wrongZCi.lower.toFixed(2)},{' '}
                      {hoveredTrial.wrongZCi.upper.toFixed(2)}] (
                      {hoveredTrial.wrongZCi.hit ? 'Kena μ' : 'Meleset'})
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
