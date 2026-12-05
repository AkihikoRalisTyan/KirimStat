import jStat from 'jstat';
import type { VarianceMode } from './presets';

/**
 * Exact two-tailed Z critical value for confidence level in percent (e.g. 95 -> 1.95996...)
 */
export function zCritical(confidenceLevelPct: number): number {
  const cl = Math.min(99.99, Math.max(50, confidenceLevelPct)) / 100;
  const alpha = 1 - cl;
  return jStat.normal.inv(1 - alpha / 2, 0, 1);
}

/**
 * Exact two-tailed Student's t critical value for confidence level in percent and df = n - 1
 */
export function tCritical(confidenceLevelPct: number, df: number): number {
  const safeDf = Math.max(1, Math.floor(df));
  const cl = Math.min(99.99, Math.max(50, confidenceLevelPct)) / 100;
  const alpha = 1 - cl;
  return jStat.studentt.inv(1 - alpha / 2, safeDf);
}

export function normalPdf(x: number): number {
  return jStat.normal.pdf(x, 0, 1);
}

export function studentTPdf(x: number, df: number): number {
  return jStat.studentt.pdf(x, Math.max(1, Math.floor(df)));
}

/**
 * Box-Muller transform for standard normal N(0, 1)
 */
export function sampleStandardNormal(): number {
  let u1 = 0;
  let u2 = 0;
  while (u1 <= 1e-12) u1 = Math.random();
  while (u2 <= 1e-12) u2 = Math.random();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Draw n samples from N(mu, sigma^2) using Box-Muller pairs
 */
export function drawNormalSample(mu: number, sigma: number, n: number): number[] {
  const count = Math.max(1, Math.floor(n));
  const safeSigma = Math.max(1e-6, sigma);
  const out = new Array<number>(count);
  let i = 0;
  while (i < count) {
    let u1 = 0;
    let u2 = 0;
    while (u1 <= 1e-12) u1 = Math.random();
    u2 = Math.random();
    const r = Math.sqrt(-2.0 * Math.log(u1));
    const theta = 2.0 * Math.PI * u2;
    out[i++] = mu + safeSigma * (r * Math.cos(theta));
    if (i < count) {
      out[i++] = mu + safeSigma * (r * Math.sin(theta));
    }
  }
  return out;
}

export interface SampleStats {
  n: number;
  mean: number;
  varianceUnbiased: number; // S^2 using n - 1
  varianceBiased: number; // using n
  stdDev: number; // S = sqrt(S^2)
  median: number;
  min: number;
  max: number;
  onTimeCount: number;
  onTimeProportion: number; // p-hat
}

export function computeSampleStats(
  data: number[],
  onTimeThreshold: number
): SampleStats {
  const n = data.length;
  if (n === 0) {
    return {
      n: 0,
      mean: NaN,
      varianceUnbiased: NaN,
      varianceBiased: NaN,
      stdDev: NaN,
      median: NaN,
      min: NaN,
      max: NaN,
      onTimeCount: 0,
      onTimeProportion: NaN,
    };
  }

  let sum = 0;
  let onTimeCount = 0;
  let min = data[0];
  let max = data[0];
  for (let i = 0; i < n; i++) {
    const v = data[i];
    sum += v;
    if (v <= onTimeThreshold) onTimeCount++;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const mean = sum / n;

  let sse = 0;
  for (let i = 0; i < n; i++) {
    const d = data[i] - mean;
    sse += d * d;
  }

  const varianceBiased = sse / n;
  const varianceUnbiased = n > 1 ? sse / (n - 1) : NaN;
  const stdDev = n > 1 ? Math.sqrt(varianceUnbiased) : NaN;

  const sorted = [...data].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const median = n % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];

  return {
    n,
    mean,
    varianceUnbiased,
    varianceBiased,
    stdDev,
    median,
    min,
    max,
    onTimeCount,
    onTimeProportion: onTimeCount / n,
  };
}

export interface ConfidenceIntervalResult {
  lower: number;
  upper: number;
  marginOfError: number;
  width: number;
  criticalValue: number;
  standardError: number;
  df: number | null;
  method: 'Z' | 't';
  critLabel: string;
}

export function computeConfidenceInterval(
  stats: SampleStats,
  confidenceLevelPct: number,
  varianceMode: VarianceMode,
  knownSigma?: number
): ConfidenceIntervalResult | null {
  const { n, mean, stdDev } = stats;
  if (n < 1 || Number.isNaN(mean)) return null;

  const alpha = 1 - confidenceLevelPct / 100;
  const halfAlphaStr = (alpha / 2).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');

  if (varianceMode === 'known') {
    if (!knownSigma || knownSigma <= 0 || Number.isNaN(knownSigma)) return null;
    const crit = zCritical(confidenceLevelPct);
    const se = knownSigma / Math.sqrt(n);
    const me = crit * se;
    return {
      lower: mean - me,
      upper: mean + me,
      marginOfError: me,
      width: 2 * me,
      criticalValue: crit,
      standardError: se,
      df: null,
      method: 'Z',
      critLabel: `Z(${halfAlphaStr}) = ${crit.toFixed(3)}`,
    };
  }

  // Unknown sigma -> Student's t with df = n - 1 (requires n >= 2)
  if (n < 2 || Number.isNaN(stdDev)) return null;
  const df = n - 1;
  const crit = tCritical(confidenceLevelPct, df);
  const se = stdDev / Math.sqrt(n);
  const me = crit * se;
  return {
    lower: mean - me,
    upper: mean + me,
    marginOfError: me,
    width: 2 * me,
    criticalValue: crit,
    standardError: se,
    df,
    method: 't',
    critLabel: `t(${halfAlphaStr}, v=${df}) = ${crit.toFixed(3)}`,
  };
}

export interface MonteCarloTrial {
  trialIndex: number;
  sample: number[];
  stats: SampleStats;
  ci: ConfidenceIntervalResult;
  hit: boolean;
  wrongZCi?: {
    lower: number;
    upper: number;
    marginOfError: number;
    hit: boolean;
  };
}

export interface MonteCarloSummary {
  trials: MonteCarloTrial[];
  hits: number;
  total: number;
  empiricalCoverage: number;
  avgMarginOfError: number;
  avgWidth: number;
  criticalValue: number;
  critLabel: string;
  zCriticalValue: number;
  wrongZHits: number;
  wrongZCoverage: number;
  wrongZAvgMarginOfError: number;
}

export function runMonteCarloSimulation(params: {
  mu: number;
  sigma: number;
  n: number;
  confidenceLevel: number;
  varianceMode: VarianceMode;
  onTimeThreshold: number;
  numTrials: number;
  compareWrongZ: boolean;
}): MonteCarloSummary {
  const {
    mu,
    sigma,
    n,
    confidenceLevel,
    varianceMode,
    onTimeThreshold,
    numTrials,
    compareWrongZ,
  } = params;

  const safeN = varianceMode === 'unknown' ? Math.max(2, Math.floor(n)) : Math.max(1, Math.floor(n));
  const safeTrials = Math.max(1, Math.min(1000, Math.floor(numTrials)));
  const zCrit = zCritical(confidenceLevel);
  const activeCrit =
    varianceMode === 'known' ? zCrit : tCritical(confidenceLevel, safeN - 1);

  const alpha = 1 - confidenceLevel / 100;
  const halfAlphaStr = (alpha / 2).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  const critLabel =
    varianceMode === 'known'
      ? `Z(${halfAlphaStr}) = ${activeCrit.toFixed(3)}`
      : `t(${halfAlphaStr}, v=${safeN - 1}) = ${activeCrit.toFixed(3)}`;

  const trials: MonteCarloTrial[] = new Array(safeTrials);
  let hits = 0;
  let sumME = 0;
  let wrongZHits = 0;
  let sumWrongZME = 0;

  for (let t = 0; t < safeTrials; t++) {
    const sample = drawNormalSample(mu, sigma, safeN);
    const stats = computeSampleStats(sample, onTimeThreshold);
    const ci = computeConfidenceInterval(
      stats,
      confidenceLevel,
      varianceMode,
      sigma
    )!;
    const hit = ci.lower <= mu && mu <= ci.upper;
    if (hit) hits++;
    sumME += ci.marginOfError;

    let wrongZCi: MonteCarloTrial['wrongZCi'] = undefined;
    if (varianceMode === 'unknown' && compareWrongZ) {
      const wrongME = zCrit * (stats.stdDev / Math.sqrt(safeN));
      const wrongLower = stats.mean - wrongME;
      const wrongUpper = stats.mean + wrongME;
      const wrongHit = wrongLower <= mu && mu <= wrongUpper;
      if (wrongHit) wrongZHits++;
      sumWrongZME += wrongME;
      wrongZCi = {
        lower: wrongLower,
        upper: wrongUpper,
        marginOfError: wrongME,
        hit: wrongHit,
      };
    }

    trials[t] = {
      trialIndex: t + 1,
      sample,
      stats,
      ci,
      hit,
      wrongZCi,
    };
  }

  return {
    trials,
    hits,
    total: safeTrials,
    empiricalCoverage: (hits / safeTrials) * 100,
    avgMarginOfError: sumME / safeTrials,
    avgWidth: (2 * sumME) / safeTrials,
    criticalValue: activeCrit,
    critLabel,
    zCriticalValue: zCrit,
    wrongZHits,
    wrongZCoverage: compareWrongZ && varianceMode === 'unknown' ? (wrongZHits / safeTrials) * 100 : 0,
    wrongZAvgMarginOfError:
      compareWrongZ && varianceMode === 'unknown' ? sumWrongZME / safeTrials : 0,
  };
}

/**
 * Expected Margin of Error for Sample Size vs Precision Curve
 */
export function expectedMarginOfError(
  n: number,
  sigma: number,
  confidenceLevelPct: number,
  varianceMode: VarianceMode
): number {
  const safeN = varianceMode === 'unknown' ? Math.max(2, n) : Math.max(1, n);
  const crit =
    varianceMode === 'known'
      ? zCritical(confidenceLevelPct)
      : tCritical(confidenceLevelPct, safeN - 1);
  return crit * (sigma / Math.sqrt(safeN));
}

export interface PrecisionPoint {
  n: number;
  marginOfError: number;
}

export function computePrecisionCurve(
  sigma: number,
  confidenceLevelPct: number,
  varianceMode: VarianceMode,
  currentN: number
): PrecisionPoint[] {
  const ns = new Set<number>();
  for (let k = 5; k <= 200; k += 5) {
    ns.add(k);
  }
  if (currentN >= 3 && currentN <= 200) {
    ns.add(currentN);
  }
  return Array.from(ns)
    .sort((a, b) => a - b)
    .map((n) => ({
      n,
      marginOfError: Number(
        expectedMarginOfError(n, sigma, confidenceLevelPct, varianceMode).toFixed(3)
      ),
    }));
}

/**
 * Exact minimum pilot size n needed to achieve expected Margin of Error <= targetME
 */
export function computeRequiredSampleSize(
  sigma: number,
  confidenceLevelPct: number,
  targetMarginOfError: number,
  varianceMode: VarianceMode
): number {
  if (targetMarginOfError <= 0 || sigma <= 0) return 2;
  const z = zCritical(confidenceLevelPct);
  const nZ = Math.max(2, Math.ceil(Math.pow((z * sigma) / targetMarginOfError, 2)));

  if (varianceMode === 'known') {
    return nZ;
  }

  // Exact iterative search for t-distribution: t(alpha/2, n-1) * sigma / sqrt(n) <= targetME
  // Since t > z for finite df, exact n >= nZ
  let n = nZ;
  const maxIter = 50000;
  while (n < nZ + maxIter) {
    const me = tCritical(confidenceLevelPct, n - 1) * (sigma / Math.sqrt(n));
    if (me <= targetMarginOfError) {
      return n;
    }
    n++;
  }
  return n;
}

export interface ParsedRawData {
  values: number[];
  invalidTokens: string[];
}

export function parseRawData(input: string): ParsedRawData {
  const tokens = input
    .split(/[\s,;|\n\r\t]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  const values: number[] = [];
  const invalidTokens: string[] = [];

  for (const token of tokens) {
    const num = Number(token);
    if (Number.isFinite(num)) {
      values.push(num);
    } else {
      invalidTokens.push(token);
    }
  }

  return { values, invalidTokens };
}

export interface DistributionCurvePoint {
  x: number;
  pdf: number;
  middlePdf: number | null;
  leftTailPdf: number | null;
  rightTailPdf: number | null;
}

/**
 * Generates points for the Z or Student's t bell curve with shaded confidence region and tails
 */
export function generateDistributionCurve(
  criticalValue: number,
  method: 'Z' | 't',
  df: number | null
): DistributionCurvePoint[] {
  const bound = Math.max(4.2, Math.min(8, criticalValue * 1.45));
  const steps = 160;
  const step = (2 * bound) / steps;
  const points: DistributionCurvePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const x = -bound + i * step;
    const pdf = method === 'Z' ? normalPdf(x) : studentTPdf(x, df ?? 9);
    const inMiddle = x >= -criticalValue && x <= criticalValue;
    const inLeft = x <= -criticalValue;
    const inRight = x >= criticalValue;

    points.push({
      x: Number(x.toFixed(3)),
      pdf: Number(pdf.toFixed(5)),
      middlePdf: inMiddle ? Number(pdf.toFixed(5)) : null,
      leftTailPdf: inLeft ? Number(pdf.toFixed(5)) : null,
      rightTailPdf: inRight ? Number(pdf.toFixed(5)) : null,
    });
  }

  return points;
}

export interface GoodEstimatorLabResult {
  mu: number;
  sigma: number;
  trueVariance: number;
  n: number;
  trials: number;
  unbiasedness: {
    meanS2Unbiased: number;
    meanS2Biased: number;
    biasUnbiased: number;
    biasBiased: number;
  };
  efficiency: {
    varMean: number;
    varMedian: number;
    efficiencyRatio: number;
    histogram: Array<{
      binCenter: number;
      meanDensity: number;
      medianDensity: number;
    }>;
  };
  consistency: Array<{
    n: number;
    nLabel: string;
    empiricalVar: number;
    theoreticalVar: number;
  }>;
}

export function runGoodEstimatorLab(
  mu: number,
  sigma: number,
  n: number,
  trials: number
): GoodEstimatorLabResult {
  const safeN = Math.max(2, Math.min(200, Math.floor(n)));
  const safeTrials = Math.max(200, Math.min(10000, Math.floor(trials)));
  const trueVariance = sigma * sigma;

  let sumS2Unbiased = 0;
  let sumS2Biased = 0;

  const means = new Float64Array(safeTrials);
  const medians = new Float64Array(safeTrials);
  const scratch = new Array<number>(safeN);

  for (let t = 0; t < safeTrials; t++) {
    let sum = 0;
    let i = 0;
    while (i < safeN) {
      let u1 = 0;
      while (u1 <= 1e-12) u1 = Math.random();
      const u2 = Math.random();
      const r = Math.sqrt(-2.0 * Math.log(u1));
      const theta = 2.0 * Math.PI * u2;
      const v1 = mu + sigma * (r * Math.cos(theta));
      scratch[i++] = v1;
      sum += v1;
      if (i < safeN) {
        const v2 = mu + sigma * (r * Math.sin(theta));
        scratch[i++] = v2;
        sum += v2;
      }
    }

    const mean = sum / safeN;
    means[t] = mean;

    let sse = 0;
    for (let k = 0; k < safeN; k++) {
      const d = scratch[k] - mean;
      sse += d * d;
    }
    sumS2Unbiased += sse / (safeN - 1);
    sumS2Biased += sse / safeN;

    scratch.sort((a, b) => a - b);
    const mid = Math.floor(safeN / 2);
    medians[t] =
      safeN % 2 === 0 ? (scratch[mid - 1] + scratch[mid]) / 2 : scratch[mid];
  }

  const meanS2Unbiased = sumS2Unbiased / safeTrials;
  const meanS2Biased = sumS2Biased / safeTrials;

  // Compute empirical variances of mean and median
  let meanOfMeans = 0;
  let meanOfMedians = 0;
  for (let t = 0; t < safeTrials; t++) {
    meanOfMeans += means[t];
    meanOfMedians += medians[t];
  }
  meanOfMeans /= safeTrials;
  meanOfMedians /= safeTrials;

  let sseMeans = 0;
  let sseMedians = 0;
  for (let t = 0; t < safeTrials; t++) {
    const dm = means[t] - meanOfMeans;
    sseMeans += dm * dm;
    const dmed = medians[t] - meanOfMedians;
    sseMedians += dmed * dmed;
  }
  const varMean = sseMeans / (safeTrials - 1);
  const varMedian = sseMedians / (safeTrials - 1);
  const efficiencyRatio = varMedian > 0 ? varMean / varMedian : 1;

  // Build overlaid density histogram for Means vs Medians
  const seApprox = sigma / Math.sqrt(safeN);
  const halfSpan = Math.max(seApprox * 4.5, 0.5);
  const minBin = mu - halfSpan;
  const maxBin = mu + halfSpan;
  const numBins = 28;
  const binWidth = (maxBin - minBin) / numBins;
  const meanCounts = new Array<number>(numBins).fill(0);
  const medianCounts = new Array<number>(numBins).fill(0);

  for (let t = 0; t < safeTrials; t++) {
    const bm = Math.floor((means[t] - minBin) / binWidth);
    if (bm >= 0 && bm < numBins) meanCounts[bm]++;
    const bmed = Math.floor((medians[t] - minBin) / binWidth);
    if (bmed >= 0 && bmed < numBins) medianCounts[bmed]++;
  }

  const histogram = Array.from({ length: numBins }, (_, idx) => {
    const binCenter = Number((minBin + (idx + 0.5) * binWidth).toFixed(2));
    return {
      binCenter,
      meanDensity: Number((meanCounts[idx] / (safeTrials * binWidth)).toFixed(4)),
      medianDensity: Number((medianCounts[idx] / (safeTrials * binWidth)).toFixed(4)),
    };
  });

  // Consistency across n in {5, 10, 30, 100, 300, 1000}
  // Because sum of n independent N(mu, sigma^2) has exact distribution N(mu, sigma^2/n),
  // we still simulate real sample means for each n using 600 trials (fast even at n=1000: 600k ops ~ 8ms)
  const consistencyNs = [5, 10, 30, 100, 300, 1000];
  const consistencyTrials = 600;
  const consistency = consistencyNs.map((size) => {
    const sampleMeans = new Float64Array(consistencyTrials);
    let sumM = 0;
    for (let t = 0; t < consistencyTrials; t++) {
      let s = 0;
      let i = 0;
      while (i < size) {
        let u1 = 0;
        while (u1 <= 1e-12) u1 = Math.random();
        const u2 = Math.random();
        const r = Math.sqrt(-2.0 * Math.log(u1));
        const theta = 2.0 * Math.PI * u2;
        s += mu + sigma * (r * Math.cos(theta));
        i++;
        if (i < size) {
          s += mu + sigma * (r * Math.sin(theta));
          i++;
        }
      }
      const m = s / size;
      sampleMeans[t] = m;
      sumM += m;
    }
    const avgM = sumM / consistencyTrials;
    let sseM = 0;
    for (let t = 0; t < consistencyTrials; t++) {
      const d = sampleMeans[t] - avgM;
      sseM += d * d;
    }
    const empiricalVar = sseM / (consistencyTrials - 1);
    return {
      n: size,
      nLabel: `n=${size}`,
      empiricalVar: Number(empiricalVar.toFixed(4)),
      theoreticalVar: Number((trueVariance / size).toFixed(4)),
    };
  });

  return {
    mu,
    sigma,
    trueVariance,
    n: safeN,
    trials: safeTrials,
    unbiasedness: {
      meanS2Unbiased,
      meanS2Biased,
      biasUnbiased: meanS2Unbiased - trueVariance,
      biasBiased: meanS2Biased - trueVariance,
    },
    efficiency: {
      varMean,
      varMedian,
      efficiencyRatio,
      histogram,
    },
    consistency,
  };
}
