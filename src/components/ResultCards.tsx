import React from 'react';
import { WORLD_BENCHMARK } from '../data/countries';
import {
  formatCompactPercent,
  formatHeight,
  formatMoney,
  formatOneInX,
  formatProbability,
  formatTopOrBottom,
  type FullEvaluation,
  percentileToIncome,
  usdMonthlyToDisplayAmount,
  type UserProfile,
  WEIGHT_PRESETS,
  type WeightPresetId,
  type WorldIncomeMode,
} from '../math/statistics';
import {
  BanknoteIcon,
  ChevronRightIcon,
  CrownTailIcon,
  FlagIcon,
  GlobeIcon,
  HeartIcon,
  RulerIcon,
  WeightIcon,
} from './Icons';

export type DetailModalKind =
  | null
  | 'verdict'
  | 'income'
  | 'height'
  | 'weight'
  | 'relationships';

interface ResultCardsProps {
  profile: UserProfile;
  evalData: FullEvaluation;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onOpenModal: (kind: DetailModalKind) => void;
}

const BillsSlider: React.FC<{
  percentile01: number;
  ariaLabel: string;
  onSlidePercentile: (p01: number) => void;
}> = ({ percentile01, ariaLabel, onSlidePercentile }) => {
  const filledBills = percentile01 * 10;
  return (
    <div className="bills-slider-wrap">
      <div className="bills-row" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => {
          const fill = Math.max(0, Math.min(1, filledBills - i));
          const lit = fill >= 0.48;
          return (
            <div key={i} className={`bill-icon ${lit ? 'lit' : ''}`}>
              <div className="bill-fill" style={{ width: `${fill * 100}%` }} />
              <span className="bill-sym">$</span>
            </div>
          );
        })}
      </div>
      <input
        type="range"
        className="bills-range"
        aria-label={ariaLabel}
        min={1}
        max={99.8}
        step={0.2}
        value={Math.min(99.8, Math.max(1, Number((percentile01 * 100).toFixed(1))))}
        onChange={(e) => onSlidePercentile(parseFloat(e.target.value) / 100)}
      />
    </div>
  );
};

const BarbellViz: React.FC<{ bmiCdf: number }> = ({ bmiCdf }) => {
  // Exact left-to-right fill barbell SVG mirroring youaredoingokay.com's weight card
  const pct = Math.min(0.98, Math.max(0.02, bmiCdf));
  const clipW = 280 * pct;
  return (
    <div className="dumbbell-wrap" aria-hidden="true">
      <svg className="dumbbell-svg" viewBox="0 0 280 38" fill="none">
        <defs>
          <clipPath id="barbell-fill-clip">
            <rect x="0" y="0" width={clipW} height="38" />
          </clipPath>
          <pattern
            id="bar-knurl"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="#ffffff" strokeWidth="1.5" opacity="0.45" />
          </pattern>
        </defs>

        {/* Unfilled barbell silhouette */}
        <g fill="#a1cfda">
          <rect x="4" y="13" width="8" height="12" rx="3" />
          <rect x="15" y="8" width="11" height="22" rx="3.5" />
          <rect x="29" y="4" width="12" height="30" rx="4" />
          <rect x="44" y="14" width="192" height="10" rx="4" />
          <rect x="239" y="4" width="12" height="30" rx="4" />
          <rect x="254" y="8" width="11" height="22" rx="3.5" />
          <rect x="268" y="13" width="8" height="12" rx="3" />
        </g>

        {/* Knurl texture on bar */}
        <rect x="58" y="15" width="164" height="8" rx="3" fill="url(#bar-knurl)" />

        {/* Filled portion */}
        <g fill="#086584" clipPath="url(#barbell-fill-clip)">
          <rect x="4" y="13" width="8" height="12" rx="3" />
          <rect x="15" y="8" width="11" height="22" rx="3.5" />
          <rect x="29" y="4" width="12" height="30" rx="4" />
          <rect x="44" y="14" width="192" height="10" rx="4" />
          <rect x="239" y="4" width="12" height="30" rx="4" />
          <rect x="254" y="8" width="11" height="22" rx="3.5" />
          <rect x="268" y="13" width="8" height="12" rx="3" />
        </g>
      </svg>
    </div>
  );
};

const HeartsRow: React.FC<{ share01: number }> = ({ share01 }) => {
  const filled = share01 * 10;
  return (
    <div className="hearts-row" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => {
        const part = Math.max(0, Math.min(1, filled - i));
        const clipId = `heart-clip-${i}`;
        return (
          <svg key={i} width="22" height="22" viewBox="0 0 24 24">
            <defs>
              <clipPath id={clipId}>
                <rect x="0" y="0" width={24 * part} height="24" />
              </clipPath>
            </defs>
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill="#efc3a6"
            />
            {part > 0 && (
              <path
                d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                fill="#d65c34"
                clipPath={`url(#${clipId})`}
              />
            )}
          </svg>
        );
      })}
    </div>
  );
};

export const ResultCards: React.FC<ResultCardsProps> = ({
  profile,
  evalData,
  onUpdateProfile,
  onOpenModal,
}) => {
  const { country } = evalData;
  const sexWord = profile.sex === 'm' ? 'men' : 'women';

  const currSym =
    profile.incomeCurrency === 'USD' ? '$' : country.currency.symbol;

  const incNatLabel = formatTopOrBottom(evalData.incomeNatPct);
  const incWorldLabel = formatTopOrBottom(evalData.incomeWorldPct);
  const htNatLabel = formatTopOrBottom(evalData.heightNatPct);
  const htWorldLabel = formatTopOrBottom(evalData.heightWorldPct);

  const bmiLower = evalData.bmiNatCdf <= 0.5;
  const bmiNatDisplay = bmiLower
    ? `Lowest ${formatCompactPercent(evalData.bmiNatCdf * 100)}`
    : `Highest ${formatCompactPercent((1 - evalData.bmiNatCdf) * 100)}`;

  const bmiWorldLower = evalData.bmiWorldCdf <= 0.5;
  const bmiWorldDisplay = bmiWorldLower
    ? `Lowest ${formatCompactPercent(evalData.bmiWorldCdf * 100)}`
    : `Highest ${formatCompactPercent((1 - evalData.bmiWorldCdf) * 100)}`;

  const bmiPillClass =
    evalData.bmiCategory === 'Healthy weight'
      ? 'healthy'
      : evalData.bmiCategory === 'Obesity'
      ? 'obese'
      : 'warn';

  // Reverse income slider handlers (drag bars to solve for income!)
  const handleSlideNationalIncome = (p01: number) => {
    const usdMo = percentileToIncome(p01, country.incomeUsdMo, country.paretoAlpha);
    const displayAmt = usdMonthlyToDisplayAmount(usdMo, profile, country);
    onUpdateProfile({ incomeAmount: Math.round(displayAmt) });
  };

  const handleSlideWorldIncome = (p01: number) => {
    const knots =
      profile.worldMode === 'ppp'
        ? WORLD_BENCHMARK.incomePppUsdMo
        : WORLD_BENCHMARK.incomeNominalUsdMo;
    const worldUsdMo = percentileToIncome(p01, knots, WORLD_BENCHMARK.paretoAlpha);
    const actualUsdMo =
      profile.worldMode === 'ppp'
        ? worldUsdMo * Math.max(0.18, country.currency.priceLevel)
        : worldUsdMo;
    const displayAmt = usdMonthlyToDisplayAmount(actualUsdMo, profile, country);
    onUpdateProfile({ incomeAmount: Math.round(displayAmt) });
  };

  // Display amounts for footers
  const ageMedianDisp = usdMonthlyToDisplayAmount(
    evalData.incomeAgeMedianUsdMo,
    profile,
    country
  );
  const ageMult =
    evalData.incomeAgeMedianUsdMo > 0
      ? evalData.incomeUsdMonthly / evalData.incomeAgeMedianUsdMo
      : 0;

  const reqTop1Display =
    evalData.requiredIncomeForTop1UsdMo !== null
      ? formatMoney(
          usdMonthlyToDisplayAmount(evalData.requiredIncomeForTop1UsdMo, profile, country),
          currSym,
          profile.incomePeriod
        )
      : null;

  const heightDiffCm = profile.heightCm - evalData.heightCohortMeanCm;
  const heightDiffText =
    profile.heightUnit === 'ft'
      ? `${Math.abs(heightDiffCm / 2.54).toFixed(1)} in ${
          heightDiffCm >= 0 ? 'above' : 'below'
        }`
      : `${Math.abs(heightDiffCm).toFixed(1)} cm ${
          heightDiffCm >= 0 ? 'above' : 'below'
        }`;

  // Composite percentile fill width (non-linear visual zoom near the 1% right tail)
  const compositePercentile01 = 1 - evalData.compositeTopPct / 100;
  const visualFillPct = Math.min(100, Math.max(2, compositePercentile01 * 100));

  return (
    <section className="results" aria-label="Your 1% comparisons">
      {/* 1. HERO 1% VERDICT CARD */}
      <article
        className={`card card-span-2 card-verdict ${
          evalData.isOnePercent ? 'victory' : ''
        }`}
        id="card-verdict"
      >
        <div className="card-head">
          <div className="card-title">
            <CrownTailIcon />
            <span>The 1% Verdict</span>
            <span className="verdict-pill">{evalData.verdict.badge}</span>
          </div>

          <select
            aria-label="Weighting model"
            className="preset-select"
            value={profile.weightPreset}
            onChange={(e) =>
              onUpdateProfile({ weightPreset: e.target.value as WeightPresetId })
            }
          >
            {Object.values(WEIGHT_PRESETS).map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        <div className="card-split card-split-divider">
          {/* Left: Country-specific correlation-adjusted composite */}
          <div>
            <p className="metric" id="verdict-national-metric">
              {evalData.compositeTopPct <= 50
                ? `Top ${formatCompactPercent(evalData.compositeTopPct)}`
                : `Bottom ${formatCompactPercent(100 - evalData.compositeTopPct)}`}
            </p>
            <div className="metric-sub">
              <FlagIcon code={country.code} name={country.name} />
              <span>
                of {sexWord} in {country.name} · Copula-adjusted
              </span>
            </div>
            <p className="verdict-quip">{evalData.verdict.subline}</p>

            <div className="tail-bar-wrap">
              <div className="tail-bar-track">
                <div
                  className="tail-bar-fill"
                  style={{ width: `${visualFillPct}%` }}
                />
                <div className="tail-bar-zone" title="Top 1% cutoff" />
              </div>
              <div className="tail-bar-labels tabular">
                <span>0% (NGMI)</span>
                <span>
                  {evalData.isOnePercent
                    ? `Cleared Top 1% by +${Math.abs(evalData.sigmaGapToOnePercent).toFixed(2)}σ`
                    : `${evalData.sigmaGapToOnePercent.toFixed(2)}σ short of Top 1%`}
                </span>
                <span>Top 1%</span>
              </div>
            </div>
          </div>

          {/* Right: Global 1% + Naive vs Correlated Joint Odds */}
          <div>
            <p className="metric">
              {evalData.worldCompositeTopPct <= 50
                ? `Top ${formatCompactPercent(evalData.worldCompositeTopPct)}`
                : `Bottom ${formatCompactPercent(100 - evalData.worldCompositeTopPct)}`}
            </p>
            <div className="metric-sub">
              <GlobeIcon />
              <span>
                Worldwide · {evalData.isWorldOnePercent ? 'Global Top 1%' : 'Not Global 1%'}
              </span>
            </div>

            <div className="copula-compare-box">
              <span className="k">Naive Income × Height</span>
              <span className="v">{formatProbability(evalData.incHtNaiveProb)}</span>

              <span className="k">
                Correlated (r = {evalData.correlations.rIncHt >= 0 ? '+' : ''}
                {evalData.correlations.rIncHt.toFixed(2)})
              </span>
              <span className="v accent">
                {formatProbability(evalData.incHtCopulaProb)} ({formatOneInX(evalData.incHtCopulaProb)})
              </span>

              <span className="k">All-metrics Copula vs Naive</span>
              <span className="v">
                {evalData.allLift >= 1.05
                  ? `${evalData.allLift.toFixed(1)}× more common`
                  : evalData.allLift <= 0.95
                  ? `${(1 / evalData.allLift).toFixed(1)}× rarer`
                  : '≈ neutral'}
              </span>
            </div>
          </div>
        </div>

        <div className="card-footer">
          <span className="tabular">
            {evalData.isOnePercent ? (
              <>
                <strong style={{ color: '#d4fb8c' }}>Top 1% secured.</strong> You rank
                ahead of {(100 - evalData.compositeTopPct).toFixed(2)}% of correlated{' '}
                {sexWord} in {country.name}.
              </>
            ) : reqTop1Display ? (
              <>
                At your current height &amp; BMI, you need{' '}
                <strong style={{ color: '#ff8e72' }}>{reqTop1Display}</strong> to
                enter the {country.name} Top 1%.
              </>
            ) : (
              <>
                Even billionaire income barely rescues this build — improve BMI or
                relocate.
              </>
            )}
          </span>

          <button
            type="button"
            className="details-btn"
            id="btn-verdict-details"
            onClick={() => onOpenModal('verdict')}
          >
            Math &amp; correlations <ChevronRightIcon />
          </button>
        </div>
      </article>

      {/* 2. INCOME CARD */}
      <article className="card card-span-2 card-earnings" id="card-income">
        <div className="card-head">
          <div className="card-title">
            <BanknoteIcon />
            <span>Income</span>
          </div>
          <span style={{ fontSize: 13, color: '#9ec0b0', fontWeight: 560 }}>
            {evalData.incomeNatTopPct <= 1
              ? 'Top 1% income cleared'
              : `Top 1% starts at ${formatMoney(
                  usdMonthlyToDisplayAmount(evalData.incomeTop1UsdMo, profile, country),
                  currSym,
                  profile.incomePeriod
                )}`}
          </span>
        </div>

        <div className="card-split card-split-divider">
          <div>
            <p className="metric">{incNatLabel.full}</p>
            <div className="metric-sub">
              <FlagIcon code={country.code} name={country.name} />
              <span>of adults in {country.name}</span>
            </div>
            <BillsSlider
              percentile01={evalData.incomeNatPct}
              ariaLabel="National income percentile"
              onSlidePercentile={handleSlideNationalIncome}
            />
          </div>

          <div>
            <p className="metric">{incWorldLabel.full}</p>
            <div className="metric-sub">
              <GlobeIcon />
              <span>Worldwide</span>
              <select
                aria-label="Worldwide income comparison mode"
                className="preset-select"
                value={profile.worldMode}
                onChange={(e) =>
                  onUpdateProfile({ worldMode: e.target.value as WorldIncomeMode })
                }
              >
                <option value="ppp">Price-adjusted</option>
                <option value="nominal">Nominal</option>
              </select>
            </div>
            <BillsSlider
              percentile01={evalData.incomeWorldPct}
              ariaLabel="Worldwide income percentile"
              onSlidePercentile={handleSlideWorldIncome}
            />
          </div>
        </div>

        <div className="card-footer">
          <span className="tabular">
            <span className="highlight-num">{ageMult.toFixed(1)}×</span> the median pay
            of{' '}
            <span className="highlight-num">
              {formatMoney(ageMedianDisp, currSym, profile.incomePeriod)}
            </span>{' '}
            for {sexWord} aged {evalData.incomeAgeBandLabel}
          </span>
          <button
            type="button"
            className="details-btn"
            onClick={() => onOpenModal('income')}
          >
            Details <ChevronRightIcon />
          </button>
        </div>
      </article>

      {/* 3. HEIGHT CARD */}
      <article className="card card-height" id="card-height">
        <div>
          <div className="card-head">
            <div className="card-title">
              <RulerIcon />
              <span>Height</span>
            </div>
          </div>

          <p className="metric">{htNatLabel.full}</p>
          <div className="metric-sub">
            <FlagIcon code={country.code} name={country.name} />
            <span>
              of {sexWord} in {country.name}
            </span>
          </div>

          <div className="ruler-bar" aria-hidden="true">
            <div
              className="ruler-fill"
              style={{ width: `${Math.min(100, Math.max(2, evalData.heightNatPct * 100))}%` }}
            />
            <div className="ruler-ticks" />
          </div>

          <div className="world-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <GlobeIcon /> Worldwide
            </span>
            <strong>{htWorldLabel.full}</strong>
          </div>
        </div>

        <div className="card-footer">
          <span>
            <span className="accent-strong">{heightDiffText}</span> the average of{' '}
            <span className="accent-strong">
              {formatHeight(evalData.heightCohortMeanCm, profile.heightUnit)}
            </span>
          </span>
          <button
            type="button"
            className="details-btn"
            onClick={() => onOpenModal('height')}
          >
            Details <ChevronRightIcon />
          </button>
        </div>
      </article>

      {/* 4. WEIGHT / PHYSIQUE CARD */}
      <article className="card card-weight" id="card-weight">
        <div>
          <div className="card-head">
            <div className="card-title">
              <WeightIcon />
              <span>Weight</span>
            </div>
          </div>

          <p className="metric">{bmiNatDisplay}</p>
          <div className="metric-sub">
            <FlagIcon code={country.code} name={country.name} />
            <span>
              of {sexWord} in {country.name} by BMI
            </span>
          </div>

          <BarbellViz bmiCdf={evalData.bmiNatCdf} />

          <div className="world-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <GlobeIcon /> Worldwide
            </span>
            <strong>{bmiWorldDisplay}</strong>
          </div>
        </div>

        <div className="card-footer">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className={`bmi-pill ${bmiPillClass}`}>
              BMI {evalData.bmi.toFixed(1)} · {evalData.bmiCategory}
            </span>
            <span style={{ fontSize: 13 }} className="tabular">
              Physique rank:{' '}
              <strong>Top {formatCompactPercent(evalData.physiqueNatTopPct)}</strong> ·
              Est. median {evalData.bmiNatMedian.toFixed(1)}
            </span>
          </div>
          <button
            type="button"
            className="details-btn"
            onClick={() => onOpenModal('weight')}
          >
            Details <ChevronRightIcon />
          </button>
        </div>
      </article>

      {/* 5. RELATIONSHIPS CARD */}
      <article className="card card-span-2 card-family" id="card-relationships">
        <div className="card-head">
          <div className="card-title">
            <HeartIcon />
            <span>Relationships</span>
          </div>
        </div>

        <div className="card-split card-split-divider">
          <div>
            <p className="metric">
              {(evalData.relationship.sameStatusShare * 100).toFixed(1)}%
            </p>
            <div className="metric-sub">
              <span>{evalData.relationship.statusLabel}</span>
            </div>
            <HeartsRow share01={evalData.relationship.sameStatusShare} />
          </div>

          <div className="rel-legend">
            {[
              {
                key: 'never',
                label: 'Never married',
                val: evalData.relationship.bracket.never,
              },
              {
                key: 'now',
                label: 'Married',
                val: evalData.relationship.bracket.married,
              },
              {
                key: 'before',
                label: 'Previously married',
                val: evalData.relationship.bracket.previously,
              },
            ].map((row) => {
              const active = profile.marriage === row.key;
              return (
                <div
                  key={row.key}
                  className={`rel-legend-row ${active ? 'active' : ''}`}
                >
                  <span className="rel-legend-left">
                    <HeartIcon
                      size={15}
                      filled={active}
                      color={active ? '#d65c34' : '#a86b49'}
                    />
                    <span>{row.label}</span>
                  </span>
                  <span className="tabular">{(row.val * 100).toFixed(1)}%</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card-footer">
          <span>
            Yours is the{' '}
            <span className="accent-strong">
              {evalData.relationship.mostCommonLabel}
            </span>{' '}
            status for {sexWord} aged {evalData.relationship.bracket.label} in{' '}
            {country.name}.
          </span>
          <button
            type="button"
            className="details-btn"
            onClick={() => onOpenModal('relationships')}
          >
            Details <ChevronRightIcon />
          </button>
        </div>
      </article>
    </section>
  );
};
