export type Region =
  | 'North America'
  | 'South America'
  | 'Europe'
  | 'Asia'
  | 'Africa'
  | 'Oceania';

export type DevTier = 'high' | 'upper_mid' | 'lower_mid' | 'low';

export interface CountryData {
  code: string;
  name: string;
  region: Region;
  devTier: DevTier;
  /** Development index 0..1 controlling income-height and income-BMI correlations */
  devIndex: number;
  /** Default measurement conventions */
  defaultHeightUnit: 'ft' | 'cm';
  defaultWeightUnit: 'lb' | 'kg';
  currency: {
    code: string;
    symbol: string;
    /** Local currency units per 1 USD (market FX) */
    fxPerUsd: number;
    /** Price level ratio relative to US (1.0 = US prices; 0.35 = 35% of US price level) */
    priceLevel: number;
  };
  /**
   * Monthly gross pre-tax adult income percentiles in USD (nominal, WID 2025 calibrated):
   * [p10, p25, p50, p75, p90, p95, p99]
   */
  incomeUsdMo: [number, number, number, number, number, number, number];
  /**
   * Pareto tail exponent above P99 (lower = heavier billionaire/top-0.1% tail)
   */
  paretoAlpha: number;
  /**
   * NCD-RisC adult mean height (cm) for ~1996-2000 birth cohort (age ~26-30)
   * plus secular cm-per-decade change (older cohorts shorter by trend * decades)
   */
  heightCm: {
    m: number;
    f: number;
    secularPerDecade: number;
  };
  /**
   * NCD-RisC 2024 approximate BMI distribution across 7 bands:
   * [<18.5, 18.5-20, 20-25, 25-30, 30-35, 35-40, 40+]
   * Generated from country-sex mean BMI and dispersion
   */
  bmiMean: {
    m: number;
    f: number;
    sdM: number;
    sdF: number;
  };
  /**
   * Marriage curve parameters (UN DESA / ACS / NFHS calibrated):
   * medianAgeM/F: age at which ~50% have ever married
   * neverFloorM/F: fraction remaining never-married at age 65+
   * prevRate: fraction of ever-married who are divorced/widowed at age 35
   * cohabBonus: prevalence of unmarried cohabitation (0..0.35)
   */
  marriage: {
    medianAgeM: number;
    medianAgeF: number;
    neverFloorM: number;
    neverFloorF: number;
    prevRate: number;
    cohabRate: number;
    source: string;
  };
  /** Optional featured order for initial table view */
  featuredRank?: number;
}

/**
 * Compact raw tuple builder so we can accurately include 105+ countries
 * calibrated against WID 2025, NCD-RisC 2024, ILOSTAT, and UN DESA data.
 */
type RawCountry = [
  code: string,
  name: string,
  region: Region,
  devTier: DevTier,
  devIndex: number,
  currCode: string,
  currSym: string,
  fx: number,
  priceLevel: number,
  /** Median USD/mo nominal, inequality ratio (P90/P50), top1 multiplier (P99/P50), paretoAlpha */
  p50UsdMo: number,
  p90Ratio: number,
  p99Ratio: number,
  paretoAlpha: number,
  /** Height cm male, female, secular cm/decade */
  htM: number,
  htF: number,
  htTrend: number,
  /** BMI mean male, female */
  bmiM: number,
  bmiF: number,
  /** Marriage median age M, F, cohab rate */
  marM: number,
  marF: number,
  cohab: number,
  featuredRank?: number
];

function buildIncomeCurve(
  p50: number,
  p90Ratio: number,
  p99Ratio: number
): [number, number, number, number, number, number, number] {
  // Exact WID 2025 US curve override is applied separately; for other countries
  // construct realistic asymmetric log-normal + Pareto knots calibrated to WID ratios
  const p10 = Math.max(8, Math.round(p50 * Math.pow(p90Ratio, -0.82)));
  const p25 = Math.max(15, Math.round(p50 * Math.pow(p90Ratio, -0.42)));
  const p75 = Math.round(p50 * Math.pow(p90Ratio, 0.51));
  const p90 = Math.round(p50 * p90Ratio);
  const p95 = Math.round(p50 * (p90Ratio * 0.58 + p99Ratio * 0.24));
  const p99 = Math.round(p50 * p99Ratio);
  return [p10, p25, Math.round(p50), p75, p90, Math.max(p90 + 1, p95), Math.max(p95 + 1, p99)];
}

const RAW_COUNTRIES: RawCountry[] = [
  // --- North America ---
  ['US', 'United States', 'North America', 'high', 0.96, 'USD', '$', 1, 1.0, 4546, 3.43, 11.47, 1.62, 177.1, 163.1, 0.2, 28.9, 29.1, 31.8, 29.4, 0.14, 1],
  ['CA', 'Canada', 'North America', 'high', 0.94, 'CAD', 'CA$', 1.38, 0.87, 3420, 2.75, 8.2, 1.85, 178.5, 164.7, 0.3, 27.6, 26.8, 32.5, 30.2, 0.22, 8],
  ['MX', 'Mexico', 'North America', 'upper_mid', 0.62, 'MXN', 'MX$', 19.5, 0.54, 710, 4.1, 16.5, 1.52, 170.3, 157.9, 0.9, 28.4, 29.2, 27.2, 24.8, 0.19, 12],
  ['CR', 'Costa Rica', 'North America', 'upper_mid', 0.68, 'CRC', '₡', 515, 0.64, 960, 3.8, 13.8, 1.6, 174.0, 160.4, 0.8, 27.5, 28.2, 29.0, 26.5, 0.22],
  ['PA', 'Panama', 'North America', 'upper_mid', 0.67, 'USD', '$', 1, 0.61, 890, 4.0, 15.2, 1.56, 173.5, 160.2, 0.7, 27.4, 28.6, 28.5, 25.8, 0.24],
  ['DO', 'Dominican Republic', 'North America', 'upper_mid', 0.57, 'DOP', 'RD$', 60, 0.49, 590, 3.6, 13.2, 1.62, 174.6, 161.2, 0.7, 26.9, 28.5, 27.0, 23.8, 0.28],
  ['GT', 'Guatemala', 'North America', 'lower_mid', 0.44, 'GTQ', 'Q', 7.75, 0.48, 330, 4.2, 16.0, 1.54, 164.4, 150.9, 0.8, 26.5, 28.0, 24.8, 22.1, 0.21],
  ['SV', 'El Salvador', 'North America', 'lower_mid', 0.48, 'USD', '$', 1, 0.51, 390, 3.5, 12.6, 1.65, 170.7, 156.4, 0.7, 27.2, 28.8, 26.0, 23.4, 0.22],
  ['HN', 'Honduras', 'North America', 'lower_mid', 0.41, 'HNL', 'L', 25.1, 0.45, 260, 4.3, 16.5, 1.52, 169.6, 155.2, 0.6, 26.4, 28.1, 25.2, 22.3, 0.25],
  ['JM', 'Jamaica', 'North America', 'upper_mid', 0.54, 'JMD', 'J$', 157, 0.57, 460, 3.7, 13.5, 1.6, 177.0, 164.3, 0.6, 25.8, 29.4, 31.5, 29.0, 0.24],
  ['PR', 'Puerto Rico', 'North America', 'high', 0.80, 'USD', '$', 1, 0.77, 1780, 3.6, 12.2, 1.64, 176.2, 162.8, 0.5, 28.6, 29.2, 30.8, 28.6, 0.16],

  // --- Europe ---
  ['GB', 'United Kingdom', 'Europe', 'high', 0.93, 'GBP', '£', 0.78, 0.89, 2980, 2.72, 8.6, 1.82, 178.2, 163.9, 0.3, 27.6, 27.2, 33.4, 31.2, 0.20, 2],
  ['DE', 'Germany', 'Europe', 'high', 0.94, 'EUR', '€', 0.92, 0.85, 3250, 2.65, 8.4, 1.84, 180.3, 166.2, 0.4, 27.3, 25.8, 34.8, 32.1, 0.18, 4],
  ['CH', 'Switzerland', 'Europe', 'high', 0.99, 'CHF', 'CHF ', 0.88, 1.24, 5950, 2.55, 8.9, 1.78, 178.7, 164.3, 0.3, 26.1, 23.9, 34.0, 31.4, 0.17, 9],
  ['FR', 'France', 'Europe', 'high', 0.92, 'EUR', '€', 0.92, 0.84, 2820, 2.58, 7.9, 1.88, 178.6, 164.5, 0.4, 26.0, 24.6, 35.2, 32.9, 0.26, 10],
  ['NL', 'Netherlands', 'Europe', 'high', 0.95, 'EUR', '€', 0.92, 0.91, 3540, 2.38, 6.8, 1.98, 183.8, 170.4, 0.3, 26.1, 25.1, 34.9, 32.2, 0.24, 11],
  ['ES', 'Spain', 'Europe', 'high', 0.89, 'EUR', '€', 0.92, 0.74, 2060, 2.68, 8.0, 1.86, 176.1, 162.0, 0.8, 27.0, 25.2, 36.4, 34.1, 0.19, 13],
  ['IT', 'Italy', 'Europe', 'high', 0.89, 'EUR', '€', 0.92, 0.77, 2240, 2.72, 8.5, 1.82, 174.4, 161.8, 0.6, 26.5, 24.6, 35.8, 32.8, 0.15, 14],
  ['NO', 'Norway', 'Europe', 'high', 0.98, 'NOK', 'kr ', 10.8, 1.07, 4650, 2.25, 6.9, 1.95, 180.5, 166.4, 0.2, 26.9, 25.4, 36.0, 33.4, 0.28],
  ['SE', 'Sweden', 'Europe', 'high', 0.96, 'SEK', 'kr ', 10.6, 0.95, 3460, 2.32, 7.4, 1.92, 180.5, 166.7, 0.3, 26.5, 25.0, 36.6, 34.0, 0.31],
  ['DK', 'Denmark', 'Europe', 'high', 0.97, 'DKK', 'kr ', 6.86, 1.06, 4050, 2.28, 7.2, 1.94, 181.9, 169.5, 0.3, 26.4, 24.9, 35.4, 32.8, 0.26],
  ['FI', 'Finland', 'Europe', 'high', 0.94, 'EUR', '€', 0.92, 0.94, 3220, 2.35, 7.1, 1.95, 180.6, 166.5, 0.3, 27.0, 25.8, 34.9, 32.5, 0.27],
  ['IS', 'Iceland', 'Europe', 'high', 0.97, 'ISK', 'kr ', 138, 1.19, 4420, 2.22, 6.5, 2.02, 182.1, 168.9, 0.3, 27.3, 26.0, 36.2, 33.8, 0.30],
  ['IE', 'Ireland', 'Europe', 'high', 0.95, 'EUR', '€', 0.92, 0.99, 3580, 2.68, 8.3, 1.84, 179.0, 164.5, 0.4, 27.8, 26.8, 35.6, 33.8, 0.16],
  ['LU', 'Luxembourg', 'Europe', 'high', 0.98, 'EUR', '€', 0.92, 1.08, 5250, 2.48, 7.6, 1.90, 178.5, 165.1, 0.3, 26.7, 24.8, 34.2, 31.8, 0.19],
  ['BE', 'Belgium', 'Europe', 'high', 0.93, 'EUR', '€', 0.92, 0.87, 3280, 2.35, 6.8, 1.98, 179.1, 163.4, 0.3, 26.5, 25.1, 34.5, 32.2, 0.22],
  ['AT', 'Austria', 'Europe', 'high', 0.94, 'EUR', '€', 0.92, 0.88, 3410, 2.48, 7.5, 1.90, 178.5, 166.9, 0.4, 26.7, 24.7, 34.1, 31.5, 0.19],
  ['PT', 'Portugal', 'Europe', 'high', 0.85, 'EUR', '€', 0.92, 0.67, 1540, 2.78, 8.6, 1.80, 174.4, 161.2, 0.9, 26.6, 25.4, 34.8, 32.8, 0.18],
  ['GR', 'Greece', 'Europe', 'high', 0.82, 'EUR', '€', 0.92, 0.67, 1280, 2.85, 9.0, 1.78, 179.3, 165.8, 0.7, 27.8, 26.2, 33.5, 30.8, 0.08],
  ['PL', 'Poland', 'Europe', 'high', 0.83, 'PLN', 'zł ', 3.98, 0.56, 1460, 2.75, 8.9, 1.78, 180.7, 165.8, 0.8, 27.5, 25.8, 30.4, 28.2, 0.12],
  ['CZ', 'Czechia', 'Europe', 'high', 0.87, 'CZK', 'Kč ', 23.3, 0.63, 1780, 2.35, 7.0, 1.96, 181.2, 168.0, 0.6, 28.0, 26.2, 32.4, 29.8, 0.16],
  ['HU', 'Hungary', 'Europe', 'high', 0.80, 'HUF', 'Ft ', 368, 0.55, 1240, 2.65, 8.4, 1.82, 176.6, 162.5, 0.6, 28.2, 26.6, 32.0, 29.5, 0.16],
  ['RO', 'Romania', 'Europe', 'upper_mid', 0.76, 'RON', 'lei ', 4.58, 0.49, 1080, 2.95, 9.8, 1.74, 177.8, 164.7, 0.8, 27.4, 26.1, 30.8, 27.8, 0.10],
  ['BG', 'Bulgaria', 'Europe', 'upper_mid', 0.74, 'BGN', 'лв ', 1.80, 0.47, 940, 3.15, 10.6, 1.70, 174.2, 164.2, 0.6, 27.2, 25.6, 31.6, 28.6, 0.15],
  ['SK', 'Slovakia', 'Europe', 'high', 0.82, 'EUR', '€', 0.92, 0.61, 1420, 2.38, 6.9, 1.96, 181.0, 167.1, 0.6, 27.4, 25.8, 31.6, 29.2, 0.12],
  ['SI', 'Slovenia', 'Europe', 'high', 0.88, 'EUR', '€', 0.92, 0.69, 2020, 2.30, 6.7, 1.98, 181.0, 167.2, 0.5, 27.2, 25.6, 33.2, 30.8, 0.22],
  ['HR', 'Croatia', 'Europe', 'high', 0.81, 'EUR', '€', 0.92, 0.59, 1380, 2.62, 8.1, 1.84, 180.8, 166.8, 0.6, 27.9, 26.0, 31.8, 29.2, 0.10],
  ['RS', 'Serbia', 'Europe', 'upper_mid', 0.72, 'RSD', 'RSD ', 108, 0.48, 760, 2.90, 9.6, 1.75, 180.7, 168.3, 0.5, 27.4, 25.6, 31.4, 28.8, 0.10],
  ['BA', 'Bosnia & Herzegovina', 'Europe', 'upper_mid', 0.68, 'BAM', 'KM ', 1.80, 0.45, 620, 2.85, 9.4, 1.76, 182.5, 167.5, 0.5, 27.1, 25.5, 30.2, 27.2, 0.08],
  ['ME', 'Montenegro', 'Europe', 'upper_mid', 0.73, 'EUR', '€', 0.92, 0.49, 820, 2.85, 9.5, 1.75, 183.3, 170.0, 0.5, 27.2, 25.5, 31.2, 28.2, 0.09],
  ['EE', 'Estonia', 'Europe', 'high', 0.87, 'EUR', '€', 0.92, 0.72, 1890, 2.65, 8.2, 1.84, 182.8, 168.7, 0.5, 27.2, 25.8, 33.4, 30.8, 0.25],
  ['LV', 'Latvia', 'Europe', 'high', 0.83, 'EUR', '€', 0.92, 0.65, 1480, 2.82, 8.9, 1.80, 181.2, 168.8, 0.5, 27.1, 25.9, 32.6, 30.2, 0.20],
  ['LT', 'Lithuania', 'Europe', 'high', 0.85, 'EUR', '€', 0.92, 0.63, 1650, 2.80, 8.8, 1.80, 180.7, 167.6, 0.5, 27.3, 25.8, 31.4, 29.0, 0.16],
  ['UA', 'Ukraine', 'Europe', 'lower_mid', 0.56, 'UAH', '₴', 41.2, 0.34, 420, 2.80, 9.6, 1.74, 181.0, 166.6, 0.5, 26.8, 25.8, 27.6, 25.0, 0.11],
  ['RU', 'Russia', 'Europe', 'upper_mid', 0.73, 'RUB', '₽', 92, 0.42, 840, 3.65, 14.5, 1.56, 176.7, 164.5, 0.5, 26.8, 26.5, 27.8, 25.4, 0.14],

  // --- Asia ---
  ['JP', 'Japan', 'Asia', 'high', 0.92, 'JPY', '¥', 152, 0.67, 2320, 2.65, 8.2, 1.84, 172.1, 158.5, 0.5, 23.8, 21.8, 31.8, 30.0, 0.04, 5],
  ['KR', 'South Korea', 'Asia', 'high', 0.92, 'KRW', '₩', 1380, 0.72, 2450, 2.75, 8.9, 1.79, 175.5, 163.2, 1.4, 24.6, 22.8, 33.8, 31.5, 0.03, 15],
  ['SG', 'Singapore', 'Asia', 'high', 0.97, 'SGD', 'S$', 1.34, 0.88, 4380, 3.15, 11.2, 1.66, 173.5, 161.3, 0.9, 24.4, 23.0, 31.0, 29.2, 0.05, 16],
  ['CN', 'China', 'Asia', 'upper_mid', 0.71, 'CNY', '¥', 7.22, 0.52, 780, 3.55, 13.8, 1.58, 175.7, 163.5, 1.8, 24.8, 23.6, 29.2, 27.2, 0.04, 17],
  ['IN', 'India', 'Asia', 'lower_mid', 0.46, 'INR', '₹', 84.5, 0.27, 178, 3.85, 17.8, 1.48, 166.5, 155.2, 0.7, 22.4, 22.6, 25.6, 21.8, 0.01, 3],
  ['ID', 'Indonesia', 'Asia', 'lower_mid', 0.54, 'IDR', 'Rp ', 15850, 0.34, 275, 3.40, 13.2, 1.60, 166.3, 154.4, 0.9, 23.4, 24.5, 26.2, 22.6, 0.02, 7],
  ['TW', 'Taiwan', 'Asia', 'high', 0.90, 'TWD', 'NT$', 32.2, 0.58, 2140, 2.68, 8.6, 1.82, 173.5, 160.7, 0.9, 24.7, 22.9, 32.6, 30.6, 0.05],
  ['HK', 'Hong Kong', 'Asia', 'high', 0.94, 'HKD', 'HK$', 7.78, 0.86, 3240, 3.35, 12.4, 1.62, 174.8, 160.6, 0.7, 24.3, 22.6, 32.4, 30.4, 0.06],
  ['AE', 'United Arab Emirates', 'Asia', 'high', 0.89, 'AED', 'AED ', 3.67, 0.74, 3450, 3.85, 15.2, 1.54, 174.1, 160.5, 0.8, 28.4, 29.0, 27.5, 24.8, 0.02],
  ['SA', 'Saudi Arabia', 'Asia', 'high', 0.82, 'SAR', 'SAR ', 3.75, 0.56, 2150, 3.80, 14.8, 1.55, 170.7, 158.8, 0.8, 28.6, 29.4, 27.0, 24.4, 0.01],
  ['QA', 'Qatar', 'Asia', 'high', 0.91, 'QAR', 'QAR ', 3.64, 0.72, 4200, 3.90, 15.6, 1.52, 173.3, 160.7, 0.7, 29.0, 29.8, 27.4, 24.6, 0.01],
  ['IL', 'Israel', 'Asia', 'high', 0.91, 'ILS', '₪', 3.70, 0.95, 3120, 3.05, 10.4, 1.72, 176.9, 162.2, 0.5, 27.0, 26.3, 28.6, 26.2, 0.08],
  ['TR', 'Turkey', 'Asia', 'upper_mid', 0.70, 'TRY', '₺', 34.5, 0.39, 790, 3.75, 14.8, 1.55, 176.4, 161.8, 1.1, 27.6, 28.4, 28.4, 25.8, 0.03],
  ['MY', 'Malaysia', 'Asia', 'upper_mid', 0.70, 'MYR', 'RM ', 4.45, 0.41, 760, 3.35, 12.6, 1.62, 169.2, 157.1, 0.9, 25.4, 26.0, 28.4, 26.2, 0.02],
  ['TH', 'Thailand', 'Asia', 'upper_mid', 0.63, 'THB', '฿', 34.8, 0.38, 490, 3.45, 13.4, 1.58, 171.6, 159.4, 1.0, 24.4, 25.2, 27.8, 25.2, 0.05],
  ['VN', 'Vietnam', 'Asia', 'lower_mid', 0.55, 'VND', '₫', 25300, 0.32, 340, 3.20, 11.8, 1.64, 168.9, 158.4, 1.2, 22.0, 21.8, 27.0, 23.8, 0.03],
  ['PH', 'Philippines', 'Asia', 'lower_mid', 0.51, 'PHP', '₱', 58.2, 0.37, 265, 3.60, 14.2, 1.56, 165.2, 154.1, 0.7, 23.6, 24.2, 27.4, 24.6, 0.14],
  ['PK', 'Pakistan', 'Asia', 'low', 0.34, 'PKR', 'Rs ', 278, 0.24, 118, 3.40, 13.5, 1.58, 167.3, 154.8, 0.5, 23.5, 24.4, 26.2, 22.4, 0.01],
  ['BD', 'Bangladesh', 'Asia', 'low', 0.40, 'BDT', '৳', 119, 0.28, 155, 3.25, 12.4, 1.62, 165.1, 152.4, 0.6, 21.8, 22.6, 25.2, 20.4, 0.01],
  ['LK', 'Sri Lanka', 'Asia', 'lower_mid', 0.52, 'LKR', 'Rs ', 295, 0.31, 240, 3.30, 12.2, 1.62, 168.1, 155.9, 0.7, 22.8, 23.8, 27.6, 23.8, 0.02],
  ['NP', 'Nepal', 'Asia', 'low', 0.33, 'NPR', 'Rs ', 135, 0.25, 105, 3.20, 11.8, 1.64, 164.4, 152.4, 0.6, 22.2, 22.6, 24.4, 20.8, 0.01],
  ['KZ', 'Kazakhstan', 'Asia', 'upper_mid', 0.71, 'KZT', '₸', 495, 0.39, 760, 3.15, 11.6, 1.66, 175.5, 161.7, 0.7, 26.6, 26.4, 27.4, 24.8, 0.07],
  ['IR', 'Iran', 'Asia', 'lower_mid', 0.58, 'USD', '$', 1, 0.31, 410, 3.45, 13.0, 1.60, 175.6, 161.2, 1.1, 26.2, 27.4, 27.8, 23.8, 0.01],
  ['IQ', 'Iraq', 'Asia', 'lower_mid', 0.49, 'IQD', 'IQD ', 1310, 0.40, 380, 3.40, 13.0, 1.60, 173.8, 158.7, 0.6, 27.8, 29.2, 26.0, 22.8, 0.01],
  ['JO', 'Jordan', 'Asia', 'lower_mid', 0.56, 'JOD', 'JD ', 0.71, 0.47, 420, 3.35, 12.8, 1.60, 174.8, 159.5, 0.7, 28.0, 29.4, 28.4, 24.6, 0.01],
  ['LB', 'Lebanon', 'Asia', 'lower_mid', 0.53, 'USD', '$', 1, 0.44, 390, 3.90, 15.6, 1.54, 179.0, 163.7, 0.8, 27.8, 27.2, 31.2, 27.4, 0.02],
  ['KH', 'Cambodia', 'Asia', 'low', 0.38, 'USD', '$', 1, 0.35, 155, 3.25, 12.0, 1.62, 165.3, 154.7, 0.7, 22.0, 22.5, 25.0, 22.2, 0.03],

  // --- South America ---
  ['BR', 'Brazil', 'South America', 'upper_mid', 0.63, 'BRL', 'R$', 5.85, 0.49, 640, 4.35, 18.2, 1.48, 175.7, 162.4, 0.9, 26.8, 27.2, 29.8, 27.2, 0.24, 6],
  ['AR', 'Argentina', 'South America', 'upper_mid', 0.68, 'ARS', 'AR$', 1015, 0.53, 780, 3.40, 12.8, 1.62, 174.8, 161.2, 0.5, 27.8, 27.6, 32.0, 29.4, 0.28, 18],
  ['CL', 'Chile', 'South America', 'high', 0.77, 'CLP', 'CL$', 965, 0.60, 1080, 3.85, 15.8, 1.54, 172.9, 159.4, 0.9, 28.2, 28.8, 32.8, 30.4, 0.24],
  ['CO', 'Colombia', 'South America', 'upper_mid', 0.60, 'COP', 'CO$', 4350, 0.41, 470, 4.25, 17.2, 1.50, 171.9, 158.0, 0.8, 26.2, 27.0, 29.4, 26.4, 0.28],
  ['PE', 'Peru', 'South America', 'upper_mid', 0.58, 'PEN', 'S/', 3.76, 0.47, 460, 3.75, 14.5, 1.56, 166.8, 154.4, 0.8, 26.5, 27.6, 29.2, 26.2, 0.27],
  ['UY', 'Uruguay', 'South America', 'high', 0.78, 'UYU', '$U ', 42.5, 0.74, 1340, 3.15, 11.2, 1.68, 174.2, 161.6, 0.5, 27.4, 27.5, 32.6, 30.2, 0.29],
  ['EC', 'Ecuador', 'South America', 'upper_mid', 0.56, 'USD', '$', 1, 0.50, 450, 3.70, 14.2, 1.58, 167.3, 155.2, 0.8, 26.8, 27.8, 27.6, 24.8, 0.24],
  ['PY', 'Paraguay', 'South America', 'lower_mid', 0.53, 'PYG', '₲', 7800, 0.41, 420, 3.80, 14.6, 1.56, 173.8, 159.8, 0.7, 26.8, 27.4, 28.4, 25.4, 0.22],
  ['BO', 'Bolivia', 'South America', 'lower_mid', 0.47, 'BOB', 'Bs ', 6.91, 0.39, 290, 3.55, 13.2, 1.60, 168.1, 155.6, 0.8, 25.8, 27.6, 26.8, 24.2, 0.22],
  ['VE', 'Venezuela', 'South America', 'lower_mid', 0.44, 'USD', '$', 1, 0.42, 240, 4.10, 16.5, 1.52, 173.5, 160.0, 0.5, 26.8, 27.4, 28.0, 25.2, 0.24],

  // --- Oceania ---
  ['AU', 'Australia', 'Oceania', 'high', 0.95, 'AUD', 'A$', 1.54, 0.97, 3980, 2.68, 8.3, 1.84, 178.8, 164.6, 0.3, 28.0, 27.2, 32.6, 30.4, 0.22, 19],
  ['NZ', 'New Zealand', 'Oceania', 'high', 0.93, 'NZD', 'NZ$', 1.68, 0.90, 3360, 2.70, 8.4, 1.82, 177.7, 164.7, 0.3, 28.2, 27.8, 32.2, 30.0, 0.23],
  ['FJ', 'Fiji', 'Oceania', 'lower_mid', 0.52, 'FJD', 'FJ$', 2.26, 0.46, 370, 3.30, 12.2, 1.62, 174.1, 164.3, 0.5, 27.8, 29.4, 26.8, 23.8, 0.08],
  ['PG', 'Papua New Guinea', 'Oceania', 'low', 0.29, 'PGK', 'K', 3.95, 0.50, 140, 3.80, 14.8, 1.55, 163.1, 156.9, 0.4, 25.2, 26.2, 24.8, 21.6, 0.08],

  // --- Africa ---
  ['ZA', 'South Africa', 'Africa', 'upper_mid', 0.56, 'ZAR', 'R ', 18.2, 0.45, 420, 5.20, 23.0, 1.42, 169.6, 158.6, 0.4, 25.8, 29.6, 33.8, 30.8, 0.18, 20],
  ['EG', 'Egypt', 'Africa', 'lower_mid', 0.48, 'EGP', 'E£', 49.5, 0.26, 210, 3.55, 14.2, 1.56, 174.6, 160.9, 0.6, 27.6, 30.4, 27.8, 23.2, 0.01],
  ['NG', 'Nigeria', 'Africa', 'low', 0.32, 'NGN', '₦', 1620, 0.26, 115, 3.70, 15.2, 1.54, 171.6, 158.1, 0.4, 23.4, 24.8, 27.4, 22.0, 0.04],
  ['KE', 'Kenya', 'Africa', 'low', 0.36, 'KES', 'KSh ', 129, 0.34, 145, 3.85, 15.8, 1.52, 170.5, 159.4, 0.4, 22.8, 24.8, 26.8, 22.6, 0.06],
  ['MA', 'Morocco', 'Africa', 'lower_mid', 0.50, 'MAD', 'MAD ', 9.95, 0.41, 295, 3.60, 14.2, 1.56, 176.4, 161.2, 0.7, 25.8, 27.6, 30.4, 25.8, 0.01],
  ['TN', 'Tunisia', 'Africa', 'lower_mid', 0.55, 'TND', 'DT ', 3.12, 0.35, 340, 3.30, 12.6, 1.60, 176.9, 161.7, 0.7, 26.4, 28.4, 31.8, 27.6, 0.01],
  ['DZ', 'Algeria', 'Africa', 'lower_mid', 0.54, 'DZD', 'DA ', 134, 0.34, 345, 3.15, 11.6, 1.64, 175.0, 162.3, 0.7, 26.2, 28.2, 31.4, 27.4, 0.01],
  ['GH', 'Ghana', 'Africa', 'low', 0.37, 'GHS', 'GH₵', 15.8, 0.33, 150, 3.70, 14.6, 1.56, 170.3, 158.9, 0.4, 23.2, 25.6, 27.6, 23.4, 0.08],
  ['ET', 'Ethiopia', 'Africa', 'low', 0.26, 'ETB', 'Br ', 122, 0.30, 82, 3.40, 13.2, 1.58, 168.8, 157.2, 0.3, 21.0, 21.6, 25.4, 20.6, 0.02],
  ['TZ', 'Tanzania', 'Africa', 'low', 0.30, 'TZS', 'TSh ', 2680, 0.31, 98, 3.55, 14.0, 1.56, 167.0, 156.9, 0.3, 22.4, 24.2, 25.4, 21.4, 0.05],
  ['UG', 'Uganda', 'Africa', 'low', 0.28, 'UGX', 'USh ', 3700, 0.30, 86, 3.65, 14.6, 1.55, 168.7, 158.5, 0.3, 22.0, 23.6, 25.0, 20.8, 0.07],
  ['SN', 'Senegal', 'Africa', 'low', 0.33, 'XOF', 'CFA ', 605, 0.37, 128, 3.50, 13.8, 1.58, 175.2, 163.9, 0.5, 22.4, 24.6, 28.6, 22.2, 0.02],
  ['CI', 'Côte d’Ivoire', 'Africa', 'low', 0.35, 'XOF', 'CFA ', 605, 0.38, 165, 3.65, 14.6, 1.55, 171.0, 159.1, 0.4, 23.2, 25.0, 27.8, 22.8, 0.08],
  ['CM', 'Cameroon', 'Africa', 'low', 0.34, 'XAF', 'CFA ', 605, 0.36, 130, 3.75, 15.0, 1.54, 172.1, 160.4, 0.4, 23.8, 26.0, 27.6, 22.6, 0.09],
  ['AO', 'Angola', 'Africa', 'low', 0.35, 'AOA', 'Kz ', 910, 0.38, 155, 4.30, 18.0, 1.48, 168.5, 158.1, 0.4, 23.2, 24.8, 26.8, 22.8, 0.14],
  ['MU', 'Mauritius', 'Africa', 'upper_mid', 0.72, 'MUR', 'Rs ', 46.2, 0.47, 790, 3.25, 12.0, 1.64, 173.0, 158.9, 0.7, 25.4, 26.2, 29.4, 26.0, 0.06],
  ['BW', 'Botswana', 'Africa', 'upper_mid', 0.58, 'BWP', 'P ', 13.6, 0.45, 410, 4.65, 19.6, 1.46, 173.2, 162.1, 0.4, 23.8, 27.6, 33.4, 30.2, 0.16],
  ['NA', 'Namibia', 'Africa', 'lower_mid', 0.52, 'NAD', 'N$ ', 18.2, 0.44, 320, 4.95, 21.5, 1.44, 170.0, 160.3, 0.4, 23.6, 26.8, 33.8, 30.6, 0.17],
  ['RW', 'Rwanda', 'Africa', 'low', 0.31, 'RWF', 'RF ', 1370, 0.30, 88, 3.85, 15.6, 1.52, 166.0, 156.7, 0.4, 21.8, 23.4, 26.6, 23.0, 0.06],
  ['ZW', 'Zimbabwe', 'Africa', 'low', 0.32, 'USD', '$', 1, 0.42, 125, 4.10, 16.8, 1.50, 170.7, 159.8, 0.3, 22.8, 25.8, 26.2, 21.8, 0.04],
];

export const COUNTRIES: CountryData[] = RAW_COUNTRIES.map((row) => {
  const [
    code,
    name,
    region,
    devTier,
    devIndex,
    currCode,
    currSym,
    fx,
    priceLevel,
    p50UsdMo,
    p90Ratio,
    p99Ratio,
    paretoAlpha,
    htM,
    htF,
    htTrend,
    bmiM,
    bmiF,
    marM,
    marF,
    cohab,
    featuredRank,
  ] = row;

  // Use exact WID 2025 knots for United States to mirror reference precision
  const incomeUsdMo: [number, number, number, number, number, number, number] =
    code === 'US'
      ? [1030, 2260, 4546, 8819, 15589, 22405, 52146]
      : buildIncomeCurve(p50UsdMo, p90Ratio, p99Ratio);

  const bmiSdBase = devTier === 'high' ? 5.1 : devTier === 'upper_mid' ? 4.8 : 4.2;
  const bmiSdM = code === 'JP' || code === 'KR' || code === 'VN' ? 3.5 : bmiSdBase;
  const bmiSdF = code === 'JP' || code === 'KR' || code === 'VN' ? 3.4 : bmiSdBase + 0.6;

  return {
    code,
    name,
    region,
    devTier,
    devIndex,
    defaultHeightUnit: code === 'US' || code === 'GB' || code === 'CA' ? 'ft' : 'cm',
    defaultWeightUnit: code === 'US' ? 'lb' : 'kg',
    currency: {
      code: currCode,
      symbol: currSym,
      fxPerUsd: fx,
      priceLevel,
    },
    incomeUsdMo,
    paretoAlpha,
    heightCm: {
      m: htM,
      f: htF,
      secularPerDecade: htTrend,
    },
    bmiMean: {
      m: bmiM,
      f: bmiF,
      sdM: bmiSdM,
      sdF: bmiSdF,
    },
    marriage: {
      medianAgeM: marM,
      medianAgeF: marF,
      neverFloorM: devTier === 'high' ? 0.085 : 0.045,
      neverFloorF: devTier === 'high' ? 0.075 : 0.04,
      prevRate: devTier === 'high' ? 0.095 : devTier === 'upper_mid' ? 0.075 : 0.055,
      cohabRate: cohab,
      source:
        code === 'US'
          ? 'US Census · ACS 2025 B12002'
          : code === 'IN'
          ? 'India NFHS-5 Demographic Survey'
          : 'UN DESA World Marriage Data',
    },
    featuredRank,
  };
});

export const COUNTRY_BY_CODE: Record<string, CountryData> = Object.fromEntries(
  COUNTRIES.map((c) => [c.code, c])
);

/**
 * Global reference distributions (WID 2025 + NCD-RisC 2024)
 */
export const WORLD_BENCHMARK = {
  /** World PPP-adjusted (int-$ at US price level) monthly pre-tax income knots */
  incomePppUsdMo: [195, 480, 1072, 2872, 6136, 9585, 21020] as [
    number,
    number,
    number,
    number,
    number,
    number,
    number
  ],
  /** World nominal market-FX monthly pre-tax income knots */
  incomeNominalUsdMo: [78, 210, 520, 1520, 3950, 6920, 17800] as [
    number,
    number,
    number,
    number,
    number,
    number,
    number
  ],
  paretoAlpha: 1.56,
  heightCm: {
    m: 171.3,
    f: 159.5,
    sdM: 7.4,
    sdF: 6.8,
  },
  bmiMean: {
    m: 25.0,
    f: 25.4,
    sdM: 4.9,
    sdF: 5.5,
  },
};

/** Helper to turn 2-letter ISO code into flag emoji */
export function isoToFlagEmoji(code: string): string {
  const upper = code.toUpperCase();
  if (upper.length !== 2) return '🌐';
  return String.fromCodePoint(
    0x1f1e6 + upper.charCodeAt(0) - 65,
    0x1f1e6 + upper.charCodeAt(1) - 65
  );
}
