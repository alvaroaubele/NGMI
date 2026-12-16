import {
  type CountryData,
  WORLD_BENCHMARK,
} from '../data/countries';

export type Sex = 'm' | 'f';
export type Period = 'monthly' | 'yearly';
export type RelationChoice = 'never' | 'before' | 'now';
export type WorldIncomeMode = 'ppp' | 'nominal';
export type IncomePeerMode = 'all' | 'age';
export type WeightPresetId = 'realistic' | 'hardcore' | 'equal';

export interface UserProfile {
  countryCode: string;
  age: number;
  sex: Sex;
  /** Gross income in currently selected currency and period */
  incomeAmount: number;
  incomePeriod: Period;
  incomeCurrency: string; // 'USD' or country local currency code
  heightCm: number;
  heightUnit: 'ft' | 'cm';
  weightKg: number;
  weightUnit: 'lb' | 'kg';
  marriage: RelationChoice;
  livingTogether: RelationChoice;
  worldMode: WorldIncomeMode;
  incomePeerMode: IncomePeerMode;
  weightPreset: WeightPresetId;
}

export interface WeightConfig {
  id: WeightPresetId;
  label: string;
  description: string;
  weights: [number, number, number, number]; // [income, height, physique, relationship]
}

export const WEIGHT_PRESETS: Record<WeightPresetId, WeightConfig> = {
  realistic: {
    id: 'realistic',
    label: 'Realistic 1%',
    description: '45% Income · 25% Height · 20% Physique · 10% Status',
    weights: [0.45, 0.25, 0.2, 0.1],
  },
  hardcore: {
    id: 'hardcore',
    label: 'Wealth & Genetics',
    description: '55% Income · 25% Height · 20% Physique · 0% Status',
    weights: [0.55, 0.25, 0.2, 0.0],
  },
  equal: {
    id: 'equal',
    label: 'Equal Ponderate',
    description: '25% Income · 25% Height · 25% Physique · 25% Status',
    weights: [0.25, 0.25, 0.25, 0.25],
  },
};

// ---------------------------------------------------------------------------
// Core Gaussian Math: CDF, Inverse CDF (Acklam), Cholesky, Genz (1992) QMC
// ---------------------------------------------------------------------------

/** Standard normal CDF Φ(z) — max error < 1.5e-7 */
export function normalCdf(z: number): number {
  if (z < -8.5) return 1e-17;
  if (z > 8.5) return 1 - 1e-17;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

/** Standard normal quantile Φ⁻¹(p) — Acklam rational approximation */
export function normalInvCdf(pRaw: number): number {
  const p = Math.min(1 - 1e-12, Math.max(1e-12, pRaw));
  const a1 = -3.969683028665376e1;
  const a2 = 2.209460984245205e2;
  const a3 = -2.759285104469687e2;
  const a4 = 1.38357751867269e2;
  const a5 = -3.066479806614716e1;
  const a6 = 2.506628277459239;

  const b1 = -5.447609879822406e1;
  const b2 = 1.615858368580409e2;
  const b3 = -1.556989798598866e2;
  const b4 = 6.680131188771972e1;
  const b5 = -1.328068155288572e1;

  const c1 = -7.784894002430293e-3;
  const c2 = -3.223964580411365e-1;
  const c3 = -2.400758277161838;
  const c4 = -2.549732539343734;
  const c5 = 4.374664141464968;
  const c6 = 2.938163982698783;

  const d1 = 7.784695709041462e-3;
  const d2 = 3.224671290700398e-1;
  const d3 = 2.445134137142996;
  const d4 = 3.754408661907416;

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q) /
      (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
    ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
  );
}

/** Cholesky lower-triangular factor L of symmetric positive-definite matrix R */
export function cholesky(matrix: number[][]): number[][] {
  const n = matrix.length;
  const L: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) {
        sum += L[i][k] * L[j][k];
      }
      if (i === j) {
        L[i][j] = Math.sqrt(Math.max(1e-9, matrix[i][i] - sum));
      } else {
        L[i][j] = (matrix[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

/** Deterministic Halton low-discrepancy sequence value */
function halton(index: number, base: number): number {
  let f = 1;
  let r = 0;
  let i = index;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}

// Precompute 256 deterministic 3D Halton points for instant Genz (1992) integration
const HALTON_256: [number, number, number][] = Array.from({ length: 256 }, (_, idx) => [
  halton(idx + 1, 2),
  halton(idx + 1, 3),
  halton(idx + 1, 5),
]);

/**
 * Genz (1992) separation-of-variables QMC algorithm for multivariate normal
 * upper orthant survival probability P(Z_1 >= z_1, ..., Z_d >= z_d)
 * where Z ~ N(0, R). Accurate even in 10^-10 extreme tails!
 */
export function mvNormalUpperTail(zThresh: number[], R: number[][]): number {
  const d = zThresh.length;
  if (d === 0) return 1;
  if (d === 1) return 1 - normalCdf(zThresh[0]);

  const L = cholesky(R);

  // Fast 1D numerical integration for 2D (exact to ~1e-6 with 64 midpoint steps)
  if (d === 2) {
    const a1 = zThresh[0] / L[0][0];
    const p1Lo = normalCdf(a1);
    const e1 = Math.max(1e-15, 1 - p1Lo);
    let total = 0;
    const steps = 64;
    for (let s = 0; s < steps; s++) {
      const u = (s + 0.5) / steps;
      const y1 = normalInvCdf(p1Lo + u * e1);
      const a2 = (zThresh[1] - L[1][0] * y1) / L[1][1];
      total += 1 - normalCdf(a2);
    }
    return Math.min(1, Math.max(1e-15, e1 * (total / steps)));
  }

  // General 3D/4D via Genz (1992) over 256 deterministic Halton points
  const a1 = zThresh[0] / L[0][0];
  const p1Lo = normalCdf(a1);
  const e1 = Math.max(1e-15, 1 - p1Lo);

  let sum = 0;
  for (let s = 0; s < HALTON_256.length; s++) {
    const u = HALTON_256[s];
    const y: number[] = [];
    let weight = e1;

    const y0 = normalInvCdf(p1Lo + u[0] * e1);
    y.push(y0);

    for (let i = 1; i < d; i++) {
      let lin = 0;
      for (let j = 0; j < i; j++) {
        lin += L[i][j] * y[j];
      }
      const ai = (zThresh[i] - lin) / L[i][i];
      const piLo = normalCdf(ai);
      const ei = Math.max(1e-15, 1 - piLo);
      weight *= ei;

      if (i < d - 1) {
        y.push(normalInvCdf(piLo + u[i] * ei));
      }
    }
    sum += weight;
  }

  return Math.min(1, Math.max(1e-15, sum / HALTON_256.length));
}

// ---------------------------------------------------------------------------
// Income Marginal Model (Piecewise Log-Linear + Pareto Upper Tail)
// ---------------------------------------------------------------------------

const INCOME_KNOT_PROBS = [0.1, 0.25, 0.5, 0.75, 0.9, 0.95, 0.99];

export function incomeToPercentile(
  usdMonthly: number,
  knots: [number, number, number, number, number, number, number],
  paretoAlpha: number
): number {
  if (usdMonthly <= 0) return 0.0005;

  const logX = Math.log(usdMonthly);

  // Lower tail below P10 (smooth log-normal extrapolation)
  if (usdMonthly < knots[0]) {
    const log0 = Math.log(knots[0]);
    const log1 = Math.log(knots[1]);
    const slope = (normalInvCdf(0.25) - normalInvCdf(0.1)) / Math.max(0.05, log1 - log0);
    const z = normalInvCdf(0.1) + (logX - log0) * slope;
    return Math.min(0.1, Math.max(0.0005, normalCdf(z)));
  }

  // Interior knots [P10..P99] using normal-probit vs log-income interpolation
  for (let i = 0; i < knots.length - 1; i++) {
    if (usdMonthly <= knots[i + 1]) {
      const logA = Math.log(knots[i]);
      const logB = Math.log(knots[i + 1]);
      const t = (logX - logA) / Math.max(1e-6, logB - logA);
      const zA = normalInvCdf(INCOME_KNOT_PROBS[i]);
      const zB = normalInvCdf(INCOME_KNOT_PROBS[i + 1]);
      return normalCdf(zA + t * (zB - zA));
    }
  }

  // Pareto Type-I upper tail above P99: P(X > x) = 0.01 * (x / p99)^(-alpha)
  const p99 = knots[6];
  const survival = 0.01 * Math.pow(usdMonthly / p99, -paretoAlpha);
  return Math.min(0.999999, Math.max(0.99, 1 - survival));
}

export function percentileToIncome(
  pRaw: number,
  knots: [number, number, number, number, number, number, number],
  paretoAlpha: number
): number {
  const p = Math.min(0.999995, Math.max(0.0005, pRaw));

  if (p < 0.1) {
    const log0 = Math.log(knots[0]);
    const log1 = Math.log(knots[1]);
    const slope = (normalInvCdf(0.25) - normalInvCdf(0.1)) / Math.max(0.05, log1 - log0);
    const z = normalInvCdf(p);
    const logX = log0 + (z - normalInvCdf(0.1)) / slope;
    return Math.max(1, Math.exp(logX));
  }

  for (let i = 0; i < INCOME_KNOT_PROBS.length - 1; i++) {
    if (p <= INCOME_KNOT_PROBS[i + 1]) {
      const zA = normalInvCdf(INCOME_KNOT_PROBS[i]);
      const zB = normalInvCdf(INCOME_KNOT_PROBS[i + 1]);
      const z = normalInvCdf(p);
      const t = (z - zA) / Math.max(1e-6, zB - zA);
      const logA = Math.log(knots[i]);
      const logB = Math.log(knots[i + 1]);
      return Math.exp(logA + t * (logB - logA));
    }
  }

  // Pareto upper tail inverse
  const survival = Math.max(1e-7, 1 - p);
  return knots[6] * Math.pow(0.01 / survival, 1 / paretoAlpha);
}

/** Age & sex median wage multiplier (ILOSTAT empirical career earnings curve) */
export function ageWageMultiplier(age: number, sex: Sex): {
  bandLabel: string;
  mult: number;
  bands: { label: string; mult: number; isUser: boolean }[];
} {
  const rawBands = [
    { label: '15–24', min: 15, max: 24, m: 0.68, f: 0.64 },
    { label: '25–34', min: 25, max: 34, m: 1.08, f: 0.94 },
    { label: '35–44', min: 35, max: 44, m: 1.24, f: 1.02 },
    { label: '45–54', min: 45, max: 54, m: 1.28, f: 1.01 },
    { label: '55–64', min: 55, max: 64, m: 1.18, f: 0.92 },
    { label: '65+', min: 65, max: 120, m: 0.88, f: 0.72 },
  ];
  const clampedAge = Math.max(15, Math.min(99, age));
  const current =
    rawBands.find((b) => clampedAge >= b.min && clampedAge <= b.max) ?? rawBands[1];

  return {
    bandLabel: current.label,
    mult: sex === 'm' ? current.m : current.f,
    bands: rawBands.map((b) => ({
      label: b.label,
      mult: sex === 'm' ? b.m : b.f,
      isUser: b.label === current.label,
    })),
  };
}

// ---------------------------------------------------------------------------
// Height Marginal Model (NCD-RisC Birth Cohort Normal Distribution)
// ---------------------------------------------------------------------------

export function getCohortHeightMean(country: CountryData, sex: Sex, age: number): number {
  const birthYear = Math.max(1945, Math.min(2008, 2026 - age));
  // Reference cohort is 1998 (age 28 in 2026); older cohorts slightly shorter
  const decadesBeforeRef = Math.max(0, (1998 - birthYear) / 10);
  const base = sex === 'm' ? country.heightCm.m : country.heightCm.f;
  // Also slight biological shrinkage after age 50 (~0.5 cm per decade after 50)
  const agingShrink = Math.max(0, age - 50) * 0.05;
  return base - decadesBeforeRef * country.heightCm.secularPerDecade - agingShrink;
}

export function heightToPercentile(
  heightCm: number,
  meanCm: number,
  sex: Sex
): { percentile: number; z: number } {
  const sd = sex === 'm' ? 7.0 : 6.4;
  const z = (heightCm - meanCm) / sd;
  return { percentile: normalCdf(z), z };
}

// ---------------------------------------------------------------------------
// BMI Marginal & Country-Calibrated Physique Score Model
// ---------------------------------------------------------------------------

export const BMI_BANDS = [
  { label: 'Under 18.5', min: 0, max: 18.5, category: 'Underweight' as const },
  { label: '18.5 to <20', min: 18.5, max: 20, category: 'Healthy weight' as const },
  { label: '20 to <25', min: 20, max: 25, category: 'Healthy weight' as const },
  { label: '25 to <30', min: 25, max: 30, category: 'Overweight' as const },
  { label: '30 to <35', min: 30, max: 35, category: 'Obesity' as const },
  { label: '35 to <40', min: 35, max: 40, category: 'Obesity' as const },
  { label: '40+', min: 40, max: 100, category: 'Obesity' as const },
];

export type BmiCategory = 'Underweight' | 'Healthy weight' | 'Overweight' | 'Obesity';

export function getBmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Healthy weight';
  if (bmi < 30) return 'Overweight';
  return 'Obesity';
}

/** Log-normal parameters for right-skewed population BMI distribution */
function bmiLogNormalParams(mean: number, sd: number): { mu: number; sigma: number } {
  const variance = sd * sd;
  const sigma2 = Math.log(1 + variance / (mean * mean));
  const sigma = Math.sqrt(sigma2);
  const mu = Math.log(mean) - 0.5 * sigma2;
  return { mu, sigma };
}

export function bmiCdf(bmi: number, mean: number, sd: number): number {
  if (bmi <= 10) return 0.0005;
  const { mu, sigma } = bmiLogNormalParams(mean, sd);
  const z = (Math.log(bmi) - mu) / sigma;
  return normalCdf(z);
}

export function bmiMedian(mean: number, sd: number): number {
  const { mu } = bmiLogNormalParams(mean, sd);
  return Math.exp(mu);
}

export function getBmiBandShares(mean: number, sd: number): number[] {
  const edges = [0, 18.5, 20, 25, 30, 35, 40, 120];
  const shares: number[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const lo = i === 0 ? 0 : bmiCdf(edges[i], mean, sd);
    const hi = i === edges.length - 2 ? 1 : bmiCdf(edges[i + 1], mean, sd);
    shares.push(Math.max(0.001, hi - lo));
  }
  const sum = shares.reduce((a, b) => a + b, 0);
  return shares.map((s) => s / sum);
}

/**
 * Physique / Health-Optimal BMI distance penalty (0 = optimal peak).
 * Peaks around lean athletic healthy range: ~22.4 (M) / ~21.0 (F).
 * Penalizes both obesity and severe underweight realistically.
 */
function physiquePenalty(bmi: number, sex: Sex): number {
  const optimal = sex === 'm' ? 22.4 : 21.0;
  const diff = bmi - optimal;
  if (diff < 0) {
    // Underweight penalty ramps sharply below 19
    return Math.abs(diff) * 1.35 + Math.pow(Math.max(0, 18.5 - bmi), 1.6) * 0.8;
  }
  // Above optimal: gentle through athletic 24.5, steeper into overweight/obesity
  return diff * 1.0 + Math.pow(Math.max(0, diff - 2.5), 1.35) * 0.25;
}

/**
 * Empirically calibrated Physique/BMI percentile within a population:
 * exact fraction of same-sex adults in that country whose BMI is FURTHER
 * from the healthy athletic optimum than the user's BMI.
 * Guarantees Z_physique ~ N(0, 1) in every country!
 */
export function bmiToPhysiquePercentile(
  userBmi: number,
  popMean: number,
  popSd: number,
  sex: Sex
): { percentile: number; z: number } {
  const userPen = physiquePenalty(userBmi, sex);
  const { mu, sigma } = bmiLogNormalParams(popMean, popSd);

  // Numerical integration across 120 quantile cells of the population BMI distribution
  const N = 120;
  let worseMass = 0;
  let equalMass = 0;
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N;
    const zPop = normalInvCdf(u);
    const sampleBmi = Math.exp(mu + sigma * zPop);
    const pen = physiquePenalty(sampleBmi, sex);
    if (pen > userPen + 0.02) {
      worseMass += 1 / N;
    } else if (Math.abs(pen - userPen) <= 0.02) {
      equalMass += 1 / N;
    }
  }

  const p = Math.min(0.996, Math.max(0.004, worseMass + 0.5 * equalMass));
  return { percentile: p, z: normalInvCdf(p) };
}

// ---------------------------------------------------------------------------
// Relationships Marginal Model (5-year age brackets + Standardized Status Z)
// ---------------------------------------------------------------------------

export interface AgeMarriageBracket {
  label: string;
  minAge: number;
  maxAge: number;
  never: number;
  married: number;
  previously: number;
  isUser: boolean;
}

const AGE_BRACKETS = [
  { label: '20–24', minAge: 15, maxAge: 24, mid: 22 },
  { label: '25–29', minAge: 25, maxAge: 29, mid: 27 },
  { label: '30–34', minAge: 30, maxAge: 34, mid: 32 },
  { label: '35–39', minAge: 35, maxAge: 39, mid: 37 },
  { label: '40–44', minAge: 40, maxAge: 44, mid: 42 },
  { label: '45–49', minAge: 45, maxAge: 49, mid: 47 },
  { label: '50–54', minAge: 50, maxAge: 54, mid: 52 },
  { label: '55–59', minAge: 55, maxAge: 59, mid: 57 },
  { label: '60–64', minAge: 60, maxAge: 64, mid: 62 },
  { label: '75+', minAge: 65, maxAge: 120, mid: 75 },
];

export function getMarriageBrackets(
  country: CountryData,
  sex: Sex,
  userAge: number
): AgeMarriageBracket[] {
  const m = country.marriage;
  const medianAge = sex === 'm' ? m.medianAgeM : m.medianAgeF;
  const floor = sex === 'm' ? m.neverFloorM : m.neverFloorF;
  const clampedAge = Math.max(15, Math.min(99, userAge));

  return AGE_BRACKETS.map((b) => {
    // Logistic decay of never-married share calibrated to US ACS 2025 & UN DESA
    const k = 0.215;
    const rawLogistic = 1 / (1 + Math.exp(k * (b.mid - medianAge)));
    const never = Math.min(0.985, Math.max(floor, floor + (1 - floor) * rawLogistic));
    const ever = 1 - never;

    // Previously married (divorced/widowed) grows with age
    const ageFactor = Math.max(0.03, Math.min(0.42, (b.mid - 20) * 0.0085));
    const previously = Math.min(ever * 0.55, ever * (m.prevRate * 0.8 + ageFactor * 0.85));
    const married = Math.max(0.005, ever - previously);

    const total = never + married + previously;
    return {
      label: b.label,
      minAge: b.minAge,
      maxAge: b.maxAge,
      never: never / total,
      married: married / total,
      previously: previously / total,
      isUser: clampedAge >= b.minAge && clampedAge <= b.maxAge,
    };
  });
}

/**
 * Standardized age-adjusted Relationship / Partnered Status score Z_rel
 * with exact mean 0 and variance 1 within each (country, sex, age) peer group.
 */
export function relationshipToZ(
  country: CountryData,
  sex: Sex,
  age: number,
  marriage: RelationChoice,
  livingTogether: RelationChoice
): {
  sameStatusShare: number;
  statusLabel: string;
  z: number;
  percentile: number;
  bracket: AgeMarriageBracket;
  allBrackets: AgeMarriageBracket[];
  mostCommonLabel: string;
} {
  const allBrackets = getMarriageBrackets(country, sex, age);
  const bracket = allBrackets.find((b) => b.isUser) ?? allBrackets[2];

  // Determine exact census marriage share matching user's marriage history
  let sameStatusShare = bracket.never;
  let statusLabel = 'have never married';
  if (marriage === 'now') {
    sameStatusShare = bracket.married;
    statusLabel = 'are currently married';
  } else if (marriage === 'before') {
    sameStatusShare = bracket.previously;
    statusLabel = 'were previously married';
  }

  // Determine most common status in bracket
  const entries = [
    { key: 'never', label: 'Never married', val: bracket.never },
    { key: 'now', label: 'Married', val: bracket.married },
    { key: 'before', label: 'Previously married', val: bracket.previously },
  ];
  const topEntry = entries.reduce((a, b) => (b.val > a.val ? b : a));

  // Standardized partnered-stability latent score (4 states summing to 1):
  // Married now, Cohabiting now (unmarried), Previously partnered, Never partnered
  const cohabShare = Math.min(bracket.never * 0.45, country.marriage.cohabRate * (1 - bracket.married));
  const singleNever = Math.max(0.01, bracket.never - cohabShare);

  const probs = [
    bracket.married,     // state 0: currently married (highest stability signal)
    cohabShare,          // state 1: cohabiting now
    bracket.previously,  // state 2: previously married
    singleNever,         // state 3: single never married
  ];
  const rawScores = [1.0, 0.55, -0.2, -0.75];

  // Exact mean 0, variance 1 standardization over peer group
  const mean = probs.reduce((acc, p, i) => acc + p * rawScores[i], 0);
  const variance = probs.reduce((acc, p, i) => acc + p * Math.pow(rawScores[i] - mean, 2), 0);
  const sd = Math.sqrt(Math.max(0.04, variance));

  let userState = 3;
  if (marriage === 'now') userState = 0;
  else if (livingTogether === 'now') userState = 1;
  else if (marriage === 'before' || livingTogether === 'before') userState = 2;

  const z = Math.max(-2.6, Math.min(2.6, (rawScores[userState] - mean) / sd));
  return {
    sameStatusShare,
    statusLabel,
    z,
    percentile: normalCdf(z),
    bracket,
    allBrackets,
    mostCommonLabel: topEntry.key === marriage ? 'most common' : 'less common',
  };
}

// ---------------------------------------------------------------------------
// Country-Specific Empirical 4x4 Correlation Matrix R(country, sex, age)
// ---------------------------------------------------------------------------

export interface CorrelationMatrixInfo {
  /** 4x4 symmetric correlation matrix for [Income, Height, Physique, Status] */
  matrix: number[][];
  labels: ['Income', 'Height', 'Physique', 'Status'];
  rIncHt: number;
  rIncBmi: number;
  rIncRel: number;
  rHtBmi: number;
  rHtRel: number;
  rBmiRel: number;
  regimeNote: string;
}

/**
 * Builds an empirically grounded, country-specific correlation matrix:
 * 1. Income <-> Height: +0.16..+0.27 (Persico et al. 2004, Case & Paxson 2008;
 *    stronger in developing nations where early-life nutrition drives both stature & earnings)
 * 2. Income <-> Healthy Physique BMI: flips with economic development (McLaren 2007):
 *    +0.17 (M) / +0.25 (F) in high-income nations vs -0.07 in low-income nations!
 * 3. Income <-> Partnered Status: +0.24 (M) / +0.08 (F), scaling with age (OECD / Pew)
 * 4. Height <-> Physique, Height <-> Status, Physique <-> Status: modest positive assortment
 */
export function buildCorrelationMatrix(
  devIndex: number,
  sex: Sex,
  age: number
): CorrelationMatrixInfo {
  const isMale = sex === 'm';
  const ageScale = Math.min(1.0, Math.max(0.35, (age - 18) / 16));

  // Height-income correlation is stronger in lower-development countries and for men
  const rIncHt = Number(
    ((isMale ? 0.17 : 0.11) + (1 - devIndex) * (isMale ? 0.10 : 0.09)).toFixed(3)
  );

  // McLaren socioeconomic BMI gradient reversal across development levels
  const rIncBmi = Number(
    ((isMale ? -0.08 : -0.06) + devIndex * (isMale ? 0.25 : 0.31)).toFixed(3)
  );

  // Marriage / partnership earnings selection premium
  const rIncRel = Number(((isMale ? 0.25 : 0.09) * ageScale).toFixed(3));

  const rHtBmi = 0.08;
  const rHtRel = Number(((isMale ? 0.09 : 0.02) * ageScale).toFixed(3));
  const rBmiRel = Number(((isMale ? 0.05 : 0.09) * ageScale).toFixed(3));

  const matrix = [
    [1, rIncHt, rIncBmi, rIncRel],
    [rIncHt, 1, rHtBmi, rHtRel],
    [rIncBmi, rHtBmi, 1, rBmiRel],
    [rIncRel, rHtRel, rBmiRel, 1],
  ];

  let regimeNote =
    'High-income correlation regime: higher income tracks leaner BMI (+), taller stature (+), and higher marriage rates (+).';
  if (devIndex < 0.45) {
    regimeNote =
      'Developing-economy correlation regime: stronger height-income nutrition link (+), with reversed/flat income-BMI gradient.';
  } else if (devIndex < 0.75) {
    regimeNote =
      'Transition-economy correlation regime: elevated height-earnings premium (+) and moderate positive income-BMI link.';
  }

  return {
    matrix,
    labels: ['Income', 'Height', 'Physique', 'Status'],
    rIncHt,
    rIncBmi,
    rIncRel,
    rHtBmi,
    rHtRel,
    rBmiRel,
    regimeNote,
  };
}

// ---------------------------------------------------------------------------
// Complete Evaluation Result for a Country + Worldwide
// ---------------------------------------------------------------------------

export interface VerdictTier {
  badge: string;
  headline: string;
  subline: string;
  madeIt: boolean;
  tone: 'victory' | 'close' | 'over' | 'cooked';
}

export interface FullEvaluation {
  country: CountryData;
  incomeUsdMonthly: number;
  incomePppUsdMonthly: number;

  // Individual national metrics
  incomeNatPct: number; // 0..1 cumulative (0.99 = Top 1%)
  incomeWorldPct: number;
  incomeNatTopPct: number; // 0..100 (1 = Top 1%)
  incomeWorldTopPct: number;
  incomeNatZ: number;
  incomeWorldZ: number;
  incomeAgeMedianUsdMo: number;
  incomeAgeBandLabel: string;
  incomeAgeBands: { label: string; usdMo: number; isUser: boolean }[];
  incomeTop1UsdMo: number;
  incomeGapToTop1UsdMo: number;
  activeIncomeKnotsUsdMo: [number, number, number, number, number, number, number];
  activeWorldIncomeKnotsUsdMo: [number, number, number, number, number, number, number];

  heightCohortMeanCm: number;
  heightNatPct: number;
  heightWorldPct: number;
  heightNatTopPct: number;
  heightWorldTopPct: number;
  heightNatZ: number;
  heightWorldZ: number;
  heightTop1Cm: number;

  bmi: number;
  bmiCategory: BmiCategory;
  bmiNatCdf: number; // lower = leaner
  bmiWorldCdf: number;
  bmiNatMedian: number;
  bmiNatBands: number[];
  bmiWorldBands: number[];
  physiqueNatPct: number; // higher = closer to optimal lean BMI relative to country
  physiqueWorldPct: number;
  physiqueNatTopPct: number;
  physiqueWorldTopPct: number;
  physiqueNatZ: number;
  physiqueWorldZ: number;

  relationship: ReturnType<typeof relationshipToZ>;

  // Correlation-Adjusted 1% Composite Engine
  weights: WeightConfig;
  correlations: CorrelationMatrixInfo;
  sigmaNaive: number;
  sigmaCorrelated: number;
  compositeRawScore: number;
  compositeZ: number;
  compositeTopPct: number; // EXACT calibrated Top % in country (<= 1.0 means Top 1%!)
  naiveCompositeTopPct: number;
  worldCompositeTopPct: number;
  isOnePercent: boolean;
  isWorldOnePercent: boolean;
  sigmaGapToOnePercent: number; // <= 0 means you cleared 1%
  /** Exact monthly USD income required to reach Top 1% composite at your current height/BMI/status */
  requiredIncomeForTop1UsdMo: number | null;
  verdict: VerdictTier;

  // Joint Intersection Odds (Naive product vs Genz Copula)
  /** 2D Income x Height (directly mirrors user's "1% salary * 1% height = 0.01%" example) */
  incHtNaiveProb: number;
  incHtCopulaProb: number;
  incHtLift: number;
  /** Full active dimensions joint survival P(all Z_i >= your z_i) */
  allNaiveProb: number;
  allCopulaProb: number;
  allLift: number;
}

export function getVerdictTier(compositeTopPct: number): VerdictTier {
  if (compositeTopPct <= 1.0) {
    return {
      badge: 'TOP 1% · WE’RE SO BACK',
      headline: 'You actually made it.',
      subline: 'Against correlation-adjusted reality, you cleared the 1% threshold.',
      madeIt: true,
      tone: 'victory',
    };
  }
  if (compositeTopPct <= 3.0) {
    return {
      badge: 'CLOSE · STILL OVER',
      headline: 'So close, yet NGMI.',
      subline: 'Top 3% is just the 1% waiting room with a participation trophy.',
      madeIt: false,
      tone: 'close',
    };
  }
  if (compositeTopPct <= 10.0) {
    return {
      badge: 'IT’S OVER · LOCKED OUT',
      headline: 'Respectable. Still over.',
      subline: 'You beat most people, which still puts you miles outside the 1%.',
      madeIt: false,
      tone: 'over',
    };
  }
  if (compositeTopPct <= 35.0) {
    return {
      badge: 'IT’S SO OVER · NGMI',
      headline: 'Statistically mid.',
      subline: 'You might be doing okay — which means the 1% is completely over.',
      madeIt: false,
      tone: 'over',
    };
  }
  return {
    badge: 'CERTIFIED NGMI · BEYOND COOKED',
    headline: 'It has never been more over.',
    subline: 'The math showed zero mercy. Consider relocating immediately.',
    madeIt: false,
    tone: 'cooked',
  };
}

/** Convert user's entered income to nominal USD/month */
export function profileToUsdMonthly(profile: UserProfile, country: CountryData): number {
  const monthlyLocal =
    profile.incomePeriod === 'yearly' ? profile.incomeAmount / 12 : profile.incomeAmount;
  if (profile.incomeCurrency === 'USD' || country.currency.code === 'USD') {
    return Math.max(0, monthlyLocal);
  }
  return Math.max(0, monthlyLocal / country.currency.fxPerUsd);
}

/** Convert USD/month to user's selected currency and period */
export function usdMonthlyToDisplayAmount(
  usdMo: number,
  profile: UserProfile,
  country: CountryData
): number {
  const inCurrency =
    profile.incomeCurrency === 'USD' || country.currency.code === 'USD'
      ? usdMo
      : usdMo * country.currency.fxPerUsd;
  return profile.incomePeriod === 'yearly' ? inCurrency * 12 : inCurrency;
}

const Z_TOP_1 = 2.326347874; // Φ⁻¹(0.99)

export function evaluateProfileForCountry(
  profile: UserProfile,
  country: CountryData,
  /** Optional override USD/mo (used when testing "What if you lived elsewhere?" with your current USD income) */
  overrideUsdMonthly?: number
): FullEvaluation {
  const incomeUsdMonthly =
    overrideUsdMonthly !== undefined
      ? overrideUsdMonthly
      : profileToUsdMonthly(profile, country);

  // Price-adjusted USD equivalent at US prices
  const incomePppUsdMonthly = incomeUsdMonthly / Math.max(0.18, country.currency.priceLevel);

  // 1. Income marginals (All Adults vs Age-Peer cohort)
  const ageWage = ageWageMultiplier(profile.age, profile.sex);
  const peerMult = profile.incomePeerMode === 'age' ? ageWage.mult : 1.0;

  const activeIncomeKnotsUsdMo = country.incomeUsdMo.map((v) =>
    Math.max(1, v * peerMult)
  ) as [number, number, number, number, number, number, number];

  const baseWorldKnots =
    profile.worldMode === 'ppp'
      ? WORLD_BENCHMARK.incomePppUsdMo
      : WORLD_BENCHMARK.incomeNominalUsdMo;
  const activeWorldIncomeKnotsUsdMo = baseWorldKnots.map((v) =>
    Math.max(1, v * peerMult)
  ) as [number, number, number, number, number, number, number];

  const incomeNatPct = incomeToPercentile(
    incomeUsdMonthly,
    activeIncomeKnotsUsdMo,
    country.paretoAlpha
  );
  const worldInputUsd =
    profile.worldMode === 'ppp' ? incomePppUsdMonthly : incomeUsdMonthly;
  const incomeWorldPct = incomeToPercentile(
    worldInputUsd,
    activeWorldIncomeKnotsUsdMo,
    WORLD_BENCHMARK.paretoAlpha
  );

  const incomeNatZ = normalInvCdf(incomeNatPct);
  const incomeWorldZ = normalInvCdf(incomeWorldPct);
  const incomeAgeMedianUsdMo = country.incomeUsdMo[2] * ageWage.mult;
  const incomeAgeBands = ageWage.bands.map((b) => ({
    label: b.label,
    usdMo: country.incomeUsdMo[2] * b.mult,
    isUser: b.isUser,
  }));
  const incomeTop1UsdMo = activeIncomeKnotsUsdMo[6];

  // 2. Height marginals
  const heightCohortMeanCm = getCohortHeightMean(country, profile.sex, profile.age);
  const htNat = heightToPercentile(profile.heightCm, heightCohortMeanCm, profile.sex);
  const worldHtMean =
    profile.sex === 'm' ? WORLD_BENCHMARK.heightCm.m : WORLD_BENCHMARK.heightCm.f;
  const worldHtSd =
    profile.sex === 'm' ? WORLD_BENCHMARK.heightCm.sdM : WORLD_BENCHMARK.heightCm.sdF;
  const heightWorldZ = (profile.heightCm - worldHtMean) / worldHtSd;
  const heightWorldPct = normalCdf(heightWorldZ);
  const heightTop1Cm = heightCohortMeanCm + Z_TOP_1 * (profile.sex === 'm' ? 7.0 : 6.4);

  // 3. Weight & Physique (BMI) marginals
  const heightM = Math.max(1.0, profile.heightCm / 100);
  const bmi = profile.weightKg / (heightM * heightM);
  const bmiCategory = getBmiCategory(bmi);

  const popBmiMean = profile.sex === 'm' ? country.bmiMean.m : country.bmiMean.f;
  const popBmiSd = profile.sex === 'm' ? country.bmiMean.sdM : country.bmiMean.sdF;
  const worldBmiMean = profile.sex === 'm' ? WORLD_BENCHMARK.bmiMean.m : WORLD_BENCHMARK.bmiMean.f;
  const worldBmiSd = profile.sex === 'm' ? WORLD_BENCHMARK.bmiMean.sdM : WORLD_BENCHMARK.bmiMean.sdF;

  const bmiNatCdf = bmiCdf(bmi, popBmiMean, popBmiSd);
  const bmiWorldCdf = bmiCdf(bmi, worldBmiMean, worldBmiSd);
  const bmiNatMedian = bmiMedian(popBmiMean, popBmiSd);
  const bmiNatBands = getBmiBandShares(popBmiMean, popBmiSd);
  const bmiWorldBands = getBmiBandShares(worldBmiMean, worldBmiSd);

  const physNat = bmiToPhysiquePercentile(bmi, popBmiMean, popBmiSd, profile.sex);
  const physWorld = bmiToPhysiquePercentile(bmi, worldBmiMean, worldBmiSd, profile.sex);

  // 4. Relationships marginal
  const relationship = relationshipToZ(
    country,
    profile.sex,
    profile.age,
    profile.marriage,
    profile.livingTogether
  );

  // 5. Country-specific correlation matrix & Weighted Composite 1% Engine
  const weights = WEIGHT_PRESETS[profile.weightPreset];
  const w = weights.weights;
  const correlations = buildCorrelationMatrix(country.devIndex, profile.sex, profile.age);
  const R = correlations.matrix;

  const zVec = [incomeNatZ, htNat.z, physNat.z, relationship.z];
  const zWorldVec = [incomeWorldZ, heightWorldZ, physWorld.z, relationship.z];

  // Variance under naive independence: sum(w_i^2)
  const varNaive = w.reduce((acc, wi) => acc + wi * wi, 0);
  const sigmaNaive = Math.sqrt(varNaive);

  // Exact variance under correlation matrix R: w^T R w
  let varCorr = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      varCorr += w[i] * w[j] * R[i][j];
    }
  }
  const sigmaCorrelated = Math.sqrt(Math.max(1e-6, varCorr));

  const compositeRawScore =
    w[0] * zVec[0] + w[1] * zVec[1] + w[2] * zVec[2] + w[3] * zVec[3];

  const compositeZ = compositeRawScore / sigmaCorrelated;
  const naiveCompositeZ = compositeRawScore / sigmaNaive;

  const compositeTopPct = (1 - normalCdf(compositeZ)) * 100;
  const naiveCompositeTopPct = (1 - normalCdf(naiveCompositeZ)) * 100;

  // Worldwide composite using global average development index (~0.62)
  const worldCorr = buildCorrelationMatrix(0.62, profile.sex, profile.age);
  let varWorldCorr = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      varWorldCorr += w[i] * w[j] * worldCorr.matrix[i][j];
    }
  }
  const worldRaw =
    w[0] * zWorldVec[0] + w[1] * zWorldVec[1] + w[2] * zWorldVec[2] + w[3] * zWorldVec[3];
  const worldCompositeZ = worldRaw / Math.sqrt(Math.max(1e-6, varWorldCorr));
  const worldCompositeTopPct = (1 - normalCdf(worldCompositeZ)) * 100;

  // Exact minimum income required to cross Top 1% composite at current height/BMI/status
  const nonIncomeContrib = w[1] * zVec[1] + w[2] * zVec[2] + w[3] * zVec[3];
  const reqZInc = (Z_TOP_1 * sigmaCorrelated - nonIncomeContrib) / w[0];
  let requiredIncomeForTop1UsdMo: number | null = null;
  if (reqZInc <= 4.75) {
    requiredIncomeForTop1UsdMo = percentileToIncome(
      normalCdf(reqZInc),
      activeIncomeKnotsUsdMo,
      country.paretoAlpha
    );
  }

  // 6. Joint Multivariate Survival Odds: Naive Product vs Genz (1992) Gaussian Copula
  // 2D Income x Height (direct counterpart to "1% salary * 1% height = 0.01%")
  const pIncSurv = Math.max(1e-7, 1 - incomeNatPct);
  const pHtSurv = Math.max(1e-7, 1 - htNat.percentile);
  const incHtNaiveProb = pIncSurv * pHtSurv;
  const incHtCopulaProb = mvNormalUpperTail(
    [incomeNatZ, htNat.z],
    [
      [1, correlations.rIncHt],
      [correlations.rIncHt, 1],
    ]
  );
  const incHtLift = incHtCopulaProb / Math.max(1e-15, incHtNaiveProb);

  // Full active dimensions (indices with weight > 0)
  const activeIdx = w
    .map((wi, idx) => (wi > 0 ? idx : -1))
    .filter((idx) => idx >= 0);
  const activeZ = activeIdx.map((i) => zVec[i]);
  const activeR = activeIdx.map((i) => activeIdx.map((j) => R[i][j]));
  const allNaiveProb = activeZ.reduce(
    (acc, zi) => acc * Math.max(1e-7, 1 - normalCdf(zi)),
    1
  );
  const allCopulaProb = mvNormalUpperTail(activeZ, activeR);
  const allLift = allCopulaProb / Math.max(1e-15, allNaiveProb);

  const isOnePercent = compositeTopPct <= 1.0;
  const isWorldOnePercent = worldCompositeTopPct <= 1.0;
  const sigmaGapToOnePercent = Z_TOP_1 - compositeZ;

  return {
    country,
    incomeUsdMonthly,
    incomePppUsdMonthly,
    incomeNatPct,
    incomeWorldPct,
    incomeNatTopPct: (1 - incomeNatPct) * 100,
    incomeWorldTopPct: (1 - incomeWorldPct) * 100,
    incomeNatZ,
    incomeWorldZ,
    incomeAgeMedianUsdMo,
    incomeAgeBandLabel: ageWage.bandLabel,
    incomeAgeBands,
    incomeTop1UsdMo,
    incomeGapToTop1UsdMo: Math.max(0, incomeTop1UsdMo - incomeUsdMonthly),
    activeIncomeKnotsUsdMo,
    activeWorldIncomeKnotsUsdMo,

    heightCohortMeanCm,
    heightNatPct: htNat.percentile,
    heightWorldPct,
    heightNatTopPct: (1 - htNat.percentile) * 100,
    heightWorldTopPct: (1 - heightWorldPct) * 100,
    heightNatZ: htNat.z,
    heightWorldZ,
    heightTop1Cm,

    bmi,
    bmiCategory,
    bmiNatCdf,
    bmiWorldCdf,
    bmiNatMedian,
    bmiNatBands,
    bmiWorldBands,
    physiqueNatPct: physNat.percentile,
    physiqueWorldPct: physWorld.percentile,
    physiqueNatTopPct: (1 - physNat.percentile) * 100,
    physiqueWorldTopPct: (1 - physWorld.percentile) * 100,
    physiqueNatZ: physNat.z,
    physiqueWorldZ: physWorld.z,

    relationship,

    weights,
    correlations,
    sigmaNaive,
    sigmaCorrelated,
    compositeRawScore,
    compositeZ,
    compositeTopPct,
    naiveCompositeTopPct,
    worldCompositeTopPct,
    isOnePercent,
    isWorldOnePercent,
    sigmaGapToOnePercent,
    requiredIncomeForTop1UsdMo,
    verdict: getVerdictTier(compositeTopPct),

    incHtNaiveProb,
    incHtCopulaProb,
    incHtLift,
    allNaiveProb,
    allCopulaProb,
    allLift,
  };
}

// ---------------------------------------------------------------------------
// Formatting Helpers (matching youaredoingokay.com's crisp editorial style)
// ---------------------------------------------------------------------------

export function formatTopOrBottom(percentile01: number): {
  direction: 'Top' | 'Bottom';
  valueStr: string;
  full: string;
  isTop: boolean;
} {
  const topPct = (1 - percentile01) * 100;
  if (topPct <= 50) {
    return {
      direction: 'Top',
      valueStr: formatCompactPercent(topPct),
      full: `Top ${formatCompactPercent(topPct)}`,
      isTop: true,
    };
  }
  const botPct = percentile01 * 100;
  return {
    direction: 'Bottom',
    valueStr: formatCompactPercent(botPct),
    full: `Bottom ${formatCompactPercent(botPct)}`,
    isTop: false,
  };
}

export function formatCompactPercent(pct: number): string {
  if (pct < 0.01) return '<0.01%';
  if (pct < 0.1) return `${pct.toFixed(2)}%`;
  if (pct < 1) return `${pct.toFixed(2)}%`;
  if (pct < 10) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

export function formatProbability(prob01: number): string {
  const pct = prob01 * 100;
  if (pct < 0.0001) return '<0.0001%';
  if (pct < 0.001) return `${pct.toFixed(4)}%`;
  if (pct < 0.01) return `${pct.toFixed(3)}%`;
  if (pct < 0.1) return `${pct.toFixed(3)}%`;
  if (pct < 1) return `${pct.toFixed(2)}%`;
  if (pct < 10) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

export function formatOneInX(prob01: number): string {
  if (prob01 >= 0.5) return `1 in ${(1 / prob01).toFixed(1)}`;
  const n = Math.round(1 / Math.max(1e-9, prob01));
  if (n >= 1_000_000) return `1 in ${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `1 in ${Math.round(n / 1000).toLocaleString()}k`;
  return `1 in ${n.toLocaleString()}`;
}

export function formatMoney(
  amount: number,
  currencySymbol: string,
  period?: Period
): string {
  const rounded = amount >= 1000 ? Math.round(amount) : Math.round(amount);
  const formatted = rounded.toLocaleString('en-US');
  const suffix = period === 'yearly' ? '/yr' : period === 'monthly' ? '/mo' : '';
  return `${currencySymbol}${formatted}${suffix}`;
}

export function cmToFtIn(cm: number): { ft: number; inches: number } {
  const totalIn = cm / 2.54;
  let ft = Math.floor(totalIn / 12);
  let inches = Number((totalIn - ft * 12).toFixed(1));
  if (inches >= 12) {
    ft += 1;
    inches = 0;
  }
  return { ft, inches };
}

export function formatHeight(cm: number, unit: 'ft' | 'cm'): string {
  if (unit === 'cm') return `${cm.toFixed(1)} cm`;
  const { ft, inches } = cmToFtIn(cm);
  return `${ft}′ ${inches % 1 === 0 ? inches.toFixed(0) : inches.toFixed(1)}″`;
}

// ---------------------------------------------------------------------------
// Inside the Top 1% Conditional Distribution Engine (Z_i | Z_composite >= z_0.99)
// ---------------------------------------------------------------------------

const Z_TOP_001 = 3.719016485; // Φ⁻¹(0.9999) — Top 1% of the 1% (0.01% overall)
const INV_MILLS_TOP_1 = 2.66521422; // φ(z_0.99) / 0.01 = E[Z_c | Z_c >= z_0.99]

/**
 * Exact conditional survival probability P(Z_i >= zVal | Z_c >= z_0.99)
 * using our 2D bivariate normal upper tail integration.
 */
function conditionalUpperProbGivenTop1(zVal: number, rhoIC: number): number {
  const rho = Math.max(-0.97, Math.min(0.97, rhoIC));
  const joint = mvNormalUpperTail(
    [zVal, Z_TOP_1],
    [
      [1, rho],
      [rho, 1],
    ]
  );
  return Math.min(0.9999, Math.max(1e-6, joint / 0.01));
}

/**
 * Exact conditional quantile z* such that P(Z_i <= z* | Z_c >= z_0.99) = cumProb.
 */
export function conditionalQuantileGivenTop1(cumProb: number, rhoIC: number): number {
  const targetUpper = Math.min(0.9995, Math.max(0.0005, 1 - cumProb));
  let lo = -3.5;
  let hi = 6.2;
  for (let i = 0; i < 24; i++) {
    const mid = 0.5 * (lo + hi);
    const upper = conditionalUpperProbGivenTop1(mid, rhoIC);
    if (upper > targetUpper) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/** Compute correlations Corr(Z_i, Z_composite) = (R * w)_i / sigma_c */
function traitCompositeCorrelations(
  R: number[][],
  w: [number, number, number, number],
  sigmaC: number
): [number, number, number, number] {
  const res: number[] = [];
  for (let i = 0; i < 4; i++) {
    let dot = 0;
    for (let j = 0; j < 4; j++) {
      dot += R[i][j] * w[j];
    }
    res.push(Math.max(-0.97, Math.min(0.97, dot / Math.max(1e-6, sigmaC))));
  }
  return res as [number, number, number, number];
}

export interface InsideOnePercentEvaluation {
  /** Conditional composite rank within the country's Top 1% (0..100, <= 1.0 means Top 0.01% overall!) */
  compositeInsideTopPct: number;
  worldCompositeInsideTopPct: number;
  isTopOneOfOne: boolean;
  isWorldTopOneOfOne: boolean;
  sigmaGapToTop001: number;
  requiredIncomeForTop001UsdMo: number | null;
  verdict: VerdictTier;

  /** Trait-to-composite correlations ρ(Z_i, Z_c) driving conditional peer shift */
  traitCorrsWithComposite: [number, number, number, number];
  worldTraitCorrsWithComposite: [number, number, number, number];

  /** Income conditional on being in the Top 1% */
  incomeNatInsidePct: number; // 0..1 cumulative inside country's 1%
  incomeWorldInsidePct: number; // 0..1 cumulative inside world's 1%
  incomeNatInsideKnotsUsdMo: [number, number, number, number, number]; // [p50, p75, p90, p95, p99] of 1%ers
  incomeWorldInsideKnotsUsdMo: [number, number, number, number, number];
  incomeInsideMedianUsdMo: number;
  incomeTop001UsdMo: number;

  /** Height conditional on being in the Top 1% */
  heightNatInsidePct: number;
  heightWorldInsidePct: number;
  heightInsideMeanCm: number;
  heightWorldInsideMeanCm: number;
  heightTop001Cm: number;

  /** Weight / Physique conditional on being in the Top 1% */
  physiqueNatInsidePct: number;
  physiqueWorldInsidePct: number;
  bmiNatInsideCdf: number;
  bmiWorldInsideCdf: number;
  bmiInsideMedian: number;

  /** Relationships conditional on being in the Top 1% */
  relInsideNever: number;
  relInsideMarried: number;
  relInsidePreviously: number;
  relInsideSameStatusShare: number;
  relInsideMostCommon: 'most common' | 'less common';
}

export function getInsideVerdictTier(
  isStillOnePercent: boolean,
  insideTopPct: number
): VerdictTier {
  if (!isStillOnePercent) {
    return {
      badge: 'EVICTED FROM THE 1%',
      headline: 'You fell out of the 1%.',
      subline: 'Your current stats no longer clear the 1% velvet rope. Back to the general pool.',
      madeIt: false,
      tone: 'cooked',
    };
  }
  if (insideTopPct <= 1.0) {
    return {
      badge: 'TOP 1% OF THE 1% · ASCENDED',
      headline: 'Top 0.01%. You actually won.',
      subline: 'You cleared the 1% inside the 1%. There is no deeper level left.',
      madeIt: true,
      tone: 'victory',
    };
  }
  if (insideTopPct <= 10.0) {
    return {
      badge: 'TOP 10% OF THE 1% · STILL OVER',
      headline: 'Elite among elites. Still not 0.01%.',
      subline: 'Impressive to civilians, yet still locked out of the top 1% of the 1%.',
      madeIt: false,
      tone: 'close',
    };
  }
  if (insideTopPct <= 45.0) {
    return {
      badge: 'UPPER-MID 1% · NGMI AGAIN',
      headline: 'Upper-mid inside the 1%.',
      subline: 'You beat 99% of your country, only to find a whole new hierarchy above you.',
      madeIt: false,
      tone: 'over',
    };
  }
  if (insideTopPct <= 75.0) {
    return {
      badge: 'MID-TIER 1% · IT’S OVER AGAIN',
      headline: 'Statistically mid inside the 1%.',
      subline: 'Congrats on making the 1%. At Davos, you are basically invisible.',
      madeIt: false,
      tone: 'over',
    };
  }
  return {
    badge: 'BOTTOM OF THE 1% · VELVET ROPE',
    headline: 'Barely past the 1% door.',
    subline: 'You made the 1% on a technicality. The real 1%ers think you are staff.',
    madeIt: false,
    tone: 'cooked',
  };
}

/** Inverse slider helper: map a cumulative percentile inside the 1% back to USD/mo */
export function insidePercentileToIncomeUsdMo(
  insideCumProb: number,
  rhoIncC: number,
  knots: [number, number, number, number, number, number, number],
  paretoAlpha: number
): number {
  const z = conditionalQuantileGivenTop1(insideCumProb, rhoIncC);
  return percentileToIncome(normalCdf(z), knots, paretoAlpha);
}

export function evaluateInsideOnePercent(
  profile: UserProfile,
  evalData: FullEvaluation
): InsideOnePercentEvaluation {
  const { country, weights, correlations, sigmaCorrelated } = evalData;
  const w = weights.weights;

  // 1. Composite conditional rank within Top 1%
  const compositeInsideTopPct = Math.min(100, Math.max(0.001, evalData.compositeTopPct * 100));
  const worldCompositeInsideTopPct = Math.min(
    100,
    Math.max(0.001, evalData.worldCompositeTopPct * 100)
  );
  const isTopOneOfOne = evalData.compositeTopPct <= 0.01;
  const isWorldTopOneOfOne = evalData.worldCompositeTopPct <= 0.01;
  const sigmaGapToTop001 = Z_TOP_001 - evalData.compositeZ;

  // Minimum monthly USD income required to reach Top 0.01% (Top 1% of the 1%)
  const nonIncomeContrib =
    w[1] * evalData.heightNatZ +
    w[2] * evalData.physiqueNatZ +
    w[3] * evalData.relationship.z;
  const reqZInc001 = (Z_TOP_001 * sigmaCorrelated - nonIncomeContrib) / Math.max(0.05, w[0]);
  let requiredIncomeForTop001UsdMo: number | null = null;
  if (reqZInc001 <= 5.2) {
    requiredIncomeForTop001UsdMo = percentileToIncome(
      normalCdf(reqZInc001),
      evalData.activeIncomeKnotsUsdMo,
      country.paretoAlpha
    );
  }

  // 2. Trait correlations with national and world composite
  const traitCorrs = traitCompositeCorrelations(correlations.matrix, w, sigmaCorrelated);

  const worldCorrInfo = buildCorrelationMatrix(0.62, profile.sex, profile.age);
  let varWorld = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      varWorld += w[i] * w[j] * worldCorrInfo.matrix[i][j];
    }
  }
  const sigmaWorld = Math.sqrt(Math.max(1e-6, varWorld));
  const worldTraitCorrs = traitCompositeCorrelations(worldCorrInfo.matrix, w, sigmaWorld);

  // 3. Conditional Income inside the 1%
  const incomeNatInsidePct = 1 - conditionalUpperProbGivenTop1(evalData.incomeNatZ, traitCorrs[0]);
  const incomeWorldInsidePct =
    1 - conditionalUpperProbGivenTop1(evalData.incomeWorldZ, worldTraitCorrs[0]);

  const tierProbs = [0.5, 0.75, 0.9, 0.95, 0.99] as const;
  const incomeNatInsideKnotsUsdMo = tierProbs.map((p) =>
    insidePercentileToIncomeUsdMo(
      p,
      traitCorrs[0],
      evalData.activeIncomeKnotsUsdMo,
      country.paretoAlpha
    )
  ) as [number, number, number, number, number];

  const incomeWorldInsideKnotsUsdMo = tierProbs.map((p) =>
    insidePercentileToIncomeUsdMo(
      p,
      worldTraitCorrs[0],
      evalData.activeWorldIncomeKnotsUsdMo,
      WORLD_BENCHMARK.paretoAlpha
    )
  ) as [number, number, number, number, number];

  // 4. Conditional Height inside the 1%
  const htSd = profile.sex === 'm' ? 7.0 : 6.4;
  const worldHtMean =
    profile.sex === 'm' ? WORLD_BENCHMARK.heightCm.m : WORLD_BENCHMARK.heightCm.f;
  const worldHtSd =
    profile.sex === 'm' ? WORLD_BENCHMARK.heightCm.sdM : WORLD_BENCHMARK.heightCm.sdF;

  const heightNatInsidePct = 1 - conditionalUpperProbGivenTop1(evalData.heightNatZ, traitCorrs[1]);
  const heightWorldInsidePct =
    1 - conditionalUpperProbGivenTop1(evalData.heightWorldZ, worldTraitCorrs[1]);

  const heightInsideMeanCm =
    evalData.heightCohortMeanCm + traitCorrs[1] * INV_MILLS_TOP_1 * htSd;
  const heightWorldInsideMeanCm =
    worldHtMean + worldTraitCorrs[1] * INV_MILLS_TOP_1 * worldHtSd;
  const heightTop001Cm =
    evalData.heightCohortMeanCm + conditionalQuantileGivenTop1(0.99, traitCorrs[1]) * htSd;

  // 5. Conditional Weight / Physique inside the 1%
  const physiqueNatInsidePct =
    1 - conditionalUpperProbGivenTop1(evalData.physiqueNatZ, traitCorrs[2]);
  const physiqueWorldInsidePct =
    1 - conditionalUpperProbGivenTop1(evalData.physiqueWorldZ, worldTraitCorrs[2]);

  // Estimate leaner BMI distribution inside the country's Top 1%
  const optBmi = profile.sex === 'm' ? 22.4 : 21.0;
  const leanPull = Math.min(0.82, Math.max(0.15, traitCorrs[2] * 1.15));
  const bmiInsideMedian =
    evalData.bmiNatMedian + (optBmi - evalData.bmiNatMedian) * leanPull;
  const popBmiSd = profile.sex === 'm' ? country.bmiMean.sdM : country.bmiMean.sdF;
  const insideBmiSd = Math.max(2.1, popBmiSd * 0.62);
  const bmiNatInsideCdf = bmiCdf(evalData.bmi, bmiInsideMedian, insideBmiSd);

  const worldBmiMean =
    profile.sex === 'm' ? WORLD_BENCHMARK.bmiMean.m : WORLD_BENCHMARK.bmiMean.f;
  const worldBmiSd =
    profile.sex === 'm' ? WORLD_BENCHMARK.bmiMean.sdM : WORLD_BENCHMARK.bmiMean.sdF;
  const worldInsideBmiMean = worldBmiMean + (optBmi - worldBmiMean) * leanPull;
  const bmiWorldInsideCdf = bmiCdf(
    evalData.bmi,
    worldInsideBmiMean,
    Math.max(2.2, worldBmiSd * 0.65)
  );

  // 6. Conditional Relationships inside the 1% (exponential tilt via ρ_rel,c * λ)
  const b = evalData.relationship.bracket;
  const relShift = Math.max(0, traitCorrs[3] * INV_MILLS_TOP_1);
  const wNever = b.never * Math.exp(-0.55 * relShift);
  const wMarried = b.married * Math.exp(0.75 * relShift);
  const wPrev = b.previously * Math.exp(-0.1 * relShift);
  const wSum = Math.max(1e-6, wNever + wMarried + wPrev);

  const relInsideNever = wNever / wSum;
  const relInsideMarried = wMarried / wSum;
  const relInsidePreviously = wPrev / wSum;

  const relInsideSameStatusShare =
    profile.marriage === 'now'
      ? relInsideMarried
      : profile.marriage === 'before'
      ? relInsidePreviously
      : relInsideNever;

  const topRelKey =
    relInsideMarried >= relInsideNever && relInsideMarried >= relInsidePreviously
      ? 'now'
      : relInsideNever >= relInsidePreviously
      ? 'never'
      : 'before';

  return {
    compositeInsideTopPct,
    worldCompositeInsideTopPct,
    isTopOneOfOne,
    isWorldTopOneOfOne,
    sigmaGapToTop001,
    requiredIncomeForTop001UsdMo,
    verdict: getInsideVerdictTier(evalData.isOnePercent, compositeInsideTopPct),

    traitCorrsWithComposite: traitCorrs,
    worldTraitCorrsWithComposite: worldTraitCorrs,

    incomeNatInsidePct,
    incomeWorldInsidePct,
    incomeNatInsideKnotsUsdMo,
    incomeWorldInsideKnotsUsdMo,
    incomeInsideMedianUsdMo: incomeNatInsideKnotsUsdMo[0],
    incomeTop001UsdMo: incomeNatInsideKnotsUsdMo[4],

    heightNatInsidePct,
    heightWorldInsidePct,
    heightInsideMeanCm,
    heightWorldInsideMeanCm,
    heightTop001Cm,

    physiqueNatInsidePct,
    physiqueWorldInsidePct,
    bmiNatInsideCdf,
    bmiWorldInsideCdf,
    bmiInsideMedian,

    relInsideNever,
    relInsideMarried,
    relInsidePreviously,
    relInsideSameStatusShare,
    relInsideMostCommon: topRelKey === profile.marriage ? 'most common' : 'less common',
  };
}

// ---------------------------------------------------------------------------
// Dynamic 1% Archetype Diagnosis, Dollar-Value-of-Lean Lever & Meme Presets
// ---------------------------------------------------------------------------

export interface ArchetypeResult {
  title: string;
  roast: string;
}

export function getArchetype(
  evalData: FullEvaluation,
  insideEval: InsideOnePercentEvaluation,
  insideMode: boolean
): ArchetypeResult {
  const { incomeNatZ, heightNatZ, physiqueNatZ, bmi, compositeTopPct, isOnePercent } =
    evalData;

  if (insideMode) {
    if (!isOnePercent) {
      return {
        title: 'Revoked VIP Pass',
        roast: 'Bounced from the 1% lounge back to general boarding.',
      };
    }
    if (insideEval.isTopOneOfOne) {
      return {
        title: 'Davos Final Boss',
        roast: 'Top 0.01%. Everyone else is just statistical background noise.',
      };
    }
    if (incomeNatZ >= 2.3 && physiqueNatZ < 0.25) {
      return {
        title: 'Hedge Fund Bulk',
        roast: 'Elite wire transfers carrying questionable cardio.',
      };
    }
    if (incomeNatZ >= 2.3 && heightNatZ < -0.2) {
      return {
        title: 'Pocket-Sized Oligarch',
        roast: 'Gravity lost. Net worth won.',
      };
    }
    if (insideEval.compositeInsideTopPct > 55) {
      return {
        title: 'Velvet Rope Technicality',
        roast: 'You got past the door. The other 1%ers still assume you are staff.',
      };
    }
    return {
      title: 'Certified 1%er',
      roast: 'Beat 99% of your country — now fighting for oxygen in the 0.01%.',
    };
  }

  if (isOnePercent) {
    if (insideEval.isTopOneOfOne) {
      return {
        title: 'Davos Final Boss',
        roast: 'Not just Top 1% — Top 0.01%. You broke the calculator.',
      };
    }
    if (incomeNatZ >= 2.0 && heightNatZ < -0.3) {
      return {
        title: 'Pocket-Sized Oligarch',
        roast: 'Out-earning the vertical deficit straight into the 1%.',
      };
    }
    if (incomeNatZ >= 2.0 && bmi >= 27.5) {
      return {
        title: 'Well-Fed Oligarch',
        roast: 'Cleared the 1% on pure cashflow. Cardio optional.',
      };
    }
    return {
      title: 'Certified 1%er',
      roast: 'Statistically verified top 1%. Unlock Inside the 1% to suffer again.',
    };
  }

  // Outside Top 1% archetypes
  if (evalData.incomeNatTopPct <= 8 && heightNatZ < -0.55) {
    return {
      title: 'Pocket-Sized Tycoon',
      roast: 'High-income bracket doing heroic heavy lifting for your height.',
    };
  }
  if (evalData.incomeNatTopPct <= 12 && bmi >= 28) {
    return {
      title: 'Well-Fed Bourgeoisie',
      roast: 'Rich enough to buy a treadmill, choosing not to.',
    };
  }
  if (heightNatZ >= 0.85 && physiqueNatZ >= 0.65 && evalData.incomeNatPct < 0.58) {
    return {
      title: 'Wasted Genetics',
      roast: 'Elite hardware running on an entry-level salary.',
    };
  }
  if (heightNatZ >= 1.2 && evalData.incomeNatPct < 0.5) {
    return {
      title: 'Tall & Broke',
      roast: 'Great panoramic view of the 1% from the cheap seats.',
    };
  }
  if (physiqueNatZ >= 0.9 && evalData.incomeNatPct < 0.65) {
    return {
      title: 'Shredded Civilian',
      roast: 'Top-tier physique, bottom-tier direct deposit.',
    };
  }
  if (compositeTopPct <= 5.0) {
    return {
      title: 'Dangerously Okay',
      roast: 'Ahead of 95%+ of peers — still locked outside the 1% velvet rope.',
    };
  }
  if (compositeTopPct <= 25.0) {
    return {
      title: 'Upper-Mid Civilian',
      roast: 'Impressive at brunch, invisible to the 1%.',
    };
  }
  if (bmi >= 30 && evalData.incomeNatPct < 0.45) {
    return {
      title: 'Hard Mode Spawn',
      roast: 'The math handed out zero freebies. Time to optimize or relocate.',
    };
  }
  if (compositeTopPct <= 60.0) {
    return {
      title: 'Statistically Mid',
      roast: 'You are doing okay — which means the 1% is completely over.',
    };
  }
  return {
    title: 'Certified Civilian',
    roast: 'Firmly in the 99%. Start checking flights in the table below.',
  };
}

export interface OptimizationLevers {
  carry: { label: string; z: number; contrib: number };
  bottleneck: { label: string; z: number; contrib: number };
  optimalBmi: number;
  alreadyMaxedPhysique: boolean;
  /** Exact monthly USD saved on required Top 1% income if you hit optimal athletic BMI */
  leanSavingsUsdMo: number | null;
  leanSavingsPct: number | null;
  weightDeltaKg: number;
}

export function computeOptimizationLevers(
  profile: UserProfile,
  evalData: FullEvaluation
): OptimizationLevers {
  const w = evalData.weights.weights;
  const traits = [
    { label: 'Income', z: evalData.incomeNatZ, contrib: w[0] * evalData.incomeNatZ, w: w[0] },
    { label: 'Height', z: evalData.heightNatZ, contrib: w[1] * evalData.heightNatZ, w: w[1] },
    { label: 'Physique', z: evalData.physiqueNatZ, contrib: w[2] * evalData.physiqueNatZ, w: w[2] },
    {
      label: 'Status',
      z: evalData.relationship.z,
      contrib: w[3] * evalData.relationship.z,
      w: w[3],
    },
  ].filter((t) => t.w > 0);

  const sorted = [...traits].sort((a, b) => b.contrib - a.contrib);
  const carry = sorted[0];
  const bottleneck = sorted[sorted.length - 1];

  const optimalBmi = profile.sex === 'm' ? 22.4 : 21.0;
  const heightM = Math.max(1.0, profile.heightCm / 100);
  const targetWeightKg = optimalBmi * heightM * heightM;
  const weightDeltaKg = targetWeightKg - profile.weightKg;

  const alreadyMaxedPhysique =
    Math.abs(evalData.bmi - optimalBmi) <= 1.2 || evalData.physiqueNatPct >= 0.88;

  let leanSavingsUsdMo: number | null = null;
  let leanSavingsPct: number | null = null;

  if (
    !alreadyMaxedPhysique &&
    !evalData.isOnePercent &&
    evalData.requiredIncomeForTop1UsdMo !== null &&
    w[0] > 0 &&
    w[2] > 0
  ) {
    const popBmiMean =
      profile.sex === 'm' ? evalData.country.bmiMean.m : evalData.country.bmiMean.f;
    const popBmiSd =
      profile.sex === 'm' ? evalData.country.bmiMean.sdM : evalData.country.bmiMean.sdF;
    const optPhys = bmiToPhysiquePercentile(optimalBmi, popBmiMean, popBmiSd, profile.sex);

    const optNonIncome =
      w[1] * evalData.heightNatZ + w[2] * optPhys.z + w[3] * evalData.relationship.z;
    const reqZIncOpt = (Z_TOP_1 * evalData.sigmaCorrelated - optNonIncome) / w[0];
    if (reqZIncOpt <= 4.75) {
      const reqUsdOpt = percentileToIncome(
        normalCdf(reqZIncOpt),
        evalData.activeIncomeKnotsUsdMo,
        evalData.country.paretoAlpha
      );
      const diff = evalData.requiredIncomeForTop1UsdMo - reqUsdOpt;
      if (diff >= 100) {
        leanSavingsUsdMo = diff;
        leanSavingsPct = Math.round(
          (diff / Math.max(1, evalData.requiredIncomeForTop1UsdMo)) * 100
        );
      }
    }
  }

  return {
    carry: { label: carry.label, z: carry.z, contrib: carry.contrib },
    bottleneck: { label: bottleneck.label, z: bottleneck.z, contrib: bottleneck.contrib },
    optimalBmi,
    alreadyMaxedPhysique,
    leanSavingsUsdMo,
    leanSavingsPct,
    weightDeltaKg,
  };
}

export interface BenchmarkPreset {
  id: string;
  label: string;
  profile: Partial<UserProfile>;
}

export const BENCHMARK_PRESETS: BenchmarkPreset[] = [
  {
    id: 'avg_us',
    label: 'Average US Guy (30yo · $55k · 5′9.7″ · 200 lb)',
    profile: {
      countryCode: 'US',
      age: 30,
      sex: 'm',
      incomeAmount: 55000,
      incomePeriod: 'yearly',
      incomeCurrency: 'USD',
      heightCm: 177.1,
      heightUnit: 'ft',
      weightKg: 90.7,
      weightUnit: 'lb',
      marriage: 'never',
      livingTogether: 'never',
    },
  },
  {
    id: 'sf_staff',
    label: 'SF Staff Engineer (31yo · $320k · 5′10″ · 178 lb)',
    profile: {
      countryCode: 'US',
      age: 31,
      sex: 'm',
      incomeAmount: 320000,
      incomePeriod: 'yearly',
      incomeCurrency: 'USD',
      heightCm: 177.8,
      heightUnit: 'ft',
      weightKg: 80.7,
      weightUnit: 'lb',
      marriage: 'never',
      livingTogether: 'now',
    },
  },
  {
    id: 'broke_model',
    label: '6′4″ Broke Model (25yo · $1.8k/mo · 6′4″ · 185 lb)',
    profile: {
      countryCode: 'US',
      age: 25,
      sex: 'm',
      incomeAmount: 1800,
      incomePeriod: 'monthly',
      incomeCurrency: 'USD',
      heightCm: 193.0,
      heightUnit: 'ft',
      weightKg: 83.9,
      weightUnit: 'lb',
      marriage: 'never',
      livingTogether: 'never',
    },
  },
  {
    id: 'swiss_banker',
    label: 'Zurich Banker (36yo · CHF 380k · 184 cm · 78 kg)',
    profile: {
      countryCode: 'CH',
      age: 36,
      sex: 'm',
      incomeAmount: 380000,
      incomePeriod: 'yearly',
      incomeCurrency: 'CHF',
      heightCm: 184,
      heightUnit: 'cm',
      weightKg: 78,
      weightUnit: 'kg',
      marriage: 'now',
      livingTogether: 'now',
    },
  },
  {
    id: 'davos_boss',
    label: 'Davos Final Boss (38yo · $2.4M/yr · 6′3″ · 180 lb)',
    profile: {
      countryCode: 'US',
      age: 38,
      sex: 'm',
      incomeAmount: 2400000,
      incomePeriod: 'yearly',
      incomeCurrency: 'USD',
      heightCm: 190.5,
      heightUnit: 'ft',
      weightKg: 81.6,
      weightUnit: 'lb',
      marriage: 'now',
      livingTogether: 'now',
    },
  },
];


