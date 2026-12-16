import React from 'react';
import { WORLD_BENCHMARK } from '../data/countries';
import {
  type ArchetypeResult,
  formatCompactPercent,
  formatHeight,
  formatMoney,
  formatOneInX,
  formatProbability,
  formatTopOrBottom,
  type FullEvaluation,
  type IncomePeerMode,
  type InsideOnePercentEvaluation,
  insidePercentileToIncomeUsdMo,
  type OptimizationLevers,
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
  LockIcon,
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

export interface GeoPassportSummary {
  totalCountries: number;
  top1Count: number;
  top001Count: number;
  richestTop1Name: string | null;
  bestCountryName: string;
  bestCountryCode: string;
  bestCountryTopPct: number;
}

interface ResultCardsProps {
  profile: UserProfile;
  evalData: FullEvaluation;
  insideEval: InsideOnePercentEvaluation;
  archetype: ArchetypeResult;
  levers: OptimizationLevers;
  geoSummary: GeoPassportSummary;
  insideMode: boolean;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onOpenModal: (kind: DetailModalKind) => void;
  onEnterInsideMode: () => void;
  onExitInsideMode: () => void;
  onSimulateOnePercent: () => void;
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

        <g fill="#a1cfda">
          <rect x="4" y="13" width="8" height="12" rx="3" />
          <rect x="15" y="8" width="11" height="22" rx="3.5" />
          <rect x="29" y="4" width="12" height="30" rx="4" />
          <rect x="44" y="14" width="192" height="10" rx="4" />
          <rect x="239" y="4" width="12" height="30" rx="4" />
          <rect x="254" y="8" width="11" height="22" rx="3.5" />
          <rect x="268" y="13" width="8" height="12" rx="3" />
        </g>

        <rect x="58" y="15" width="164" height="8" rx="3" fill="url(#bar-knurl)" />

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
  insideEval,
  archetype,
  levers,
  geoSummary,
  insideMode,
  onUpdateProfile,
  onOpenModal,
  onEnterInsideMode,
  onExitInsideMode,
  onSimulateOnePercent,
}) => {
  const { country } = evalData;
  const sexWord = profile.sex === 'm' ? 'men' : 'women';
  const currSym = profile.incomeCurrency === 'USD' ? '$' : country.currency.symbol;

  const activeIncomeNatPct = insideMode ? insideEval.incomeNatInsidePct : evalData.incomeNatPct;
  const activeIncomeWorldPct = insideMode
    ? insideEval.incomeWorldInsidePct
    : evalData.incomeWorldPct;

  const activeHeightNatPct = insideMode ? insideEval.heightNatInsidePct : evalData.heightNatPct;
  const activeHeightWorldPct = insideMode
    ? insideEval.heightWorldInsidePct
    : evalData.heightWorldPct;

  const activeBmiNatCdf = insideMode ? insideEval.bmiNatInsideCdf : evalData.bmiNatCdf;
  const activeBmiWorldCdf = insideMode ? insideEval.bmiWorldInsideCdf : evalData.bmiWorldCdf;
  const activePhysiqueTopPct = insideMode
    ? (1 - insideEval.physiqueNatInsidePct) * 100
    : evalData.physiqueNatTopPct;

  const incNatLabel = formatTopOrBottom(activeIncomeNatPct);
  const incWorldLabel = formatTopOrBottom(activeIncomeWorldPct);
  const htNatLabel = formatTopOrBottom(activeHeightNatPct);
  const htWorldLabel = formatTopOrBottom(activeHeightWorldPct);

  const bmiLower = activeBmiNatCdf <= 0.5;
  const bmiNatDisplay = bmiLower
    ? `Lowest ${formatCompactPercent(activeBmiNatCdf * 100)}`
    : `Highest ${formatCompactPercent((1 - activeBmiNatCdf) * 100)}`;

  const bmiWorldLower = activeBmiWorldCdf <= 0.5;
  const bmiWorldDisplay = bmiWorldLower
    ? `Lowest ${formatCompactPercent(activeBmiWorldCdf * 100)}`
    : `Highest ${formatCompactPercent((1 - activeBmiWorldCdf) * 100)}`;

  const bmiPillClass =
    evalData.bmiCategory === 'Healthy weight'
      ? 'healthy'
      : evalData.bmiCategory === 'Obesity'
      ? 'obese'
      : 'warn';

  // Reverse income sliders respecting both Inside-1% mode and Age-Peer mode
  const handleSlideNationalIncome = (p01: number) => {
    const usdMo = insideMode
      ? insidePercentileToIncomeUsdMo(
          p01,
          insideEval.traitCorrsWithComposite[0],
          evalData.activeIncomeKnotsUsdMo,
          country.paretoAlpha
        )
      : percentileToIncome(p01, evalData.activeIncomeKnotsUsdMo, country.paretoAlpha);
    const displayAmt = usdMonthlyToDisplayAmount(usdMo, profile, country);
    onUpdateProfile({ incomeAmount: Math.round(displayAmt) });
  };

  const handleSlideWorldIncome = (p01: number) => {
    const worldUsdMo = insideMode
      ? insidePercentileToIncomeUsdMo(
          p01,
          insideEval.worldTraitCorrsWithComposite[0],
          evalData.activeWorldIncomeKnotsUsdMo,
          WORLD_BENCHMARK.paretoAlpha
        )
      : percentileToIncome(
          p01,
          evalData.activeWorldIncomeKnotsUsdMo,
          WORLD_BENCHMARK.paretoAlpha
        );
    const actualUsdMo =
      profile.worldMode === 'ppp'
        ? worldUsdMo * Math.max(0.18, country.currency.priceLevel)
        : worldUsdMo;
    const displayAmt = usdMonthlyToDisplayAmount(actualUsdMo, profile, country);
    onUpdateProfile({ incomeAmount: Math.round(displayAmt) });
  };

  const refMedianUsdMo = insideMode
    ? insideEval.incomeInsideMedianUsdMo
    : evalData.incomeAgeMedianUsdMo;
  const refMedianDisp = usdMonthlyToDisplayAmount(refMedianUsdMo, profile, country);
  const refMult = refMedianUsdMo > 0 ? evalData.incomeUsdMonthly / refMedianUsdMo : 0;

  const reqTop1Display =
    evalData.requiredIncomeForTop1UsdMo !== null
      ? formatMoney(
          usdMonthlyToDisplayAmount(evalData.requiredIncomeForTop1UsdMo, profile, country),
          currSym,
          profile.incomePeriod
        )
      : null;

  const reqTop001Display =
    insideEval.requiredIncomeForTop001UsdMo !== null
      ? formatMoney(
          usdMonthlyToDisplayAmount(
            insideEval.requiredIncomeForTop001UsdMo,
            profile,
            country
          ),
          currSym,
          profile.incomePeriod
        )
      : null;

  const leanSavingsDisplay =
    levers.leanSavingsUsdMo !== null
      ? formatMoney(
          usdMonthlyToDisplayAmount(levers.leanSavingsUsdMo, profile, country),
          currSym,
          profile.incomePeriod
        )
      : null;

  const refHeightMeanCm = insideMode
    ? insideEval.heightInsideMeanCm
    : evalData.heightCohortMeanCm;
  const heightDiffCm = profile.heightCm - refHeightMeanCm;
  const heightDiffText =
    profile.heightUnit === 'ft'
      ? `${Math.abs(heightDiffCm / 2.54).toFixed(1)} in ${
          heightDiffCm >= 0 ? 'above' : 'below'
        }`
      : `${Math.abs(heightDiffCm).toFixed(1)} cm ${
          heightDiffCm >= 0 ? 'above' : 'below'
        }`;

  const relShare = insideMode
    ? insideEval.relInsideSameStatusShare
    : evalData.relationship.sameStatusShare;
  const relNever = insideMode
    ? insideEval.relInsideNever
    : evalData.relationship.bracket.never;
  const relMarried = insideMode
    ? insideEval.relInsideMarried
    : evalData.relationship.bracket.married;
  const relPrev = insideMode
    ? insideEval.relInsidePreviously
    : evalData.relationship.bracket.previously;
  const relMostCommon = insideMode
    ? insideEval.relInsideMostCommon
    : evalData.relationship.mostCommonLabel;

  const verdictCardClasses = ['card', 'card-span-2', 'card-verdict'];
  if (insideMode) {
    verdictCardClasses.push('inside-mode');
    if (!evalData.isOnePercent) verdictCardClasses.push('evicted');
    else if (insideEval.isTopOneOfOne) verdictCardClasses.push('victory');
  } else if (evalData.isOnePercent) {
    verdictCardClasses.push('victory');
  }

  const activeVerdict = insideMode ? insideEval.verdict : evalData.verdict;
  const activeNatTopPct = insideMode
    ? insideEval.compositeInsideTopPct
    : evalData.compositeTopPct;
  const activeWorldTopPct = insideMode
    ? insideEval.worldCompositeInsideTopPct
    : evalData.worldCompositeTopPct;

  const visualFillPct = insideMode
    ? evalData.isOnePercent
      ? Math.min(100, Math.max(2, 100 - insideEval.compositeInsideTopPct))
      : 2
    : Math.min(100, Math.max(2, 100 - evalData.compositeTopPct));

  return (
    <section
      className="results"
      aria-label={insideMode ? 'Your rankings inside the Top 1%' : 'Your 1% comparisons'}
    >
      {/* 1. HERO VERDICT CARD */}
      <article className={verdictCardClasses.join(' ')} id="card-verdict">
        <div className="card-head">
          <div className="card-title">
            <CrownTailIcon />
            <span>{insideMode ? 'Inside the 1% Verdict' : 'The 1% Verdict'}</span>
            <span className="verdict-pill">{activeVerdict.badge}</span>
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
          {/* Left: National Rank */}
          <div>
            <p className="metric" id="verdict-national-metric">
              {insideMode && !evalData.isOnePercent
                ? 'Outside 1%'
                : activeNatTopPct <= 50
                ? `Top ${formatCompactPercent(activeNatTopPct)}`
                : `Bottom ${formatCompactPercent(100 - activeNatTopPct)}`}
            </p>
            <div className="metric-sub">
              <FlagIcon code={country.code} name={country.name} />
              <span>
                {insideMode
                  ? `of Top 1% ${sexWord} in ${country.name} (${formatCompactPercent(
                      evalData.compositeTopPct
                    )} overall)`
                  : `of ${sexWord} in ${country.name}${
                      profile.incomePeerMode === 'age'
                        ? ` · Age ${evalData.incomeAgeBandLabel} income`
                        : ' · Copula-adjusted'
                    }`}
              </span>
            </div>
            <p className="verdict-quip">{activeVerdict.subline}</p>

            <div className="tail-bar-wrap">
              <div className="tail-bar-track">
                <div
                  className="tail-bar-fill"
                  style={{ width: `${visualFillPct}%` }}
                />
                <div
                  className="tail-bar-zone"
                  title={insideMode ? 'Top 1% of 1% (0.01%)' : 'Top 1% cutoff'}
                />
              </div>
              <div className="tail-bar-labels tabular">
                <span>{insideMode ? 'Bottom of 1%' : '0% (NGMI)'}</span>
                <span>
                  {insideMode
                    ? !evalData.isOnePercent
                      ? `${evalData.sigmaGapToOnePercent.toFixed(2)}σ below 1% cutoff`
                      : insideEval.isTopOneOfOne
                      ? `Cleared Top 0.01% by +${Math.abs(
                          insideEval.sigmaGapToTop001
                        ).toFixed(2)}σ`
                      : `${insideEval.sigmaGapToTop001.toFixed(2)}σ short of Top 0.01%`
                    : evalData.isOnePercent
                    ? `Cleared Top 1% by +${Math.abs(
                        evalData.sigmaGapToOnePercent
                      ).toFixed(2)}σ`
                    : `${evalData.sigmaGapToOnePercent.toFixed(2)}σ short of Top 1%`}
                </span>
                <span>{insideMode ? 'Top 0.01%' : 'Top 1%'}</span>
              </div>
            </div>
          </div>

          {/* Right: Worldwide Rank + Copula Box */}
          <div>
            <p className="metric">
              {insideMode && !evalData.isWorldOnePercent
                ? 'Outside 1%'
                : activeWorldTopPct <= 50
                ? `Top ${formatCompactPercent(activeWorldTopPct)}`
                : `Bottom ${formatCompactPercent(100 - activeWorldTopPct)}`}
            </p>
            <div className="metric-sub">
              <GlobeIcon />
              <span>
                {insideMode
                  ? evalData.isWorldOnePercent
                    ? `of Worldwide Top 1% (${
                        insideEval.isWorldTopOneOfOne ? 'Global 0.01%' : 'Not 0.01%'
                      })`
                    : 'Not in Worldwide Top 1%'
                  : `Worldwide · ${
                      evalData.isWorldOnePercent ? 'Global Top 1%' : 'Not Global 1%'
                    }`}
              </span>
            </div>

            {insideMode ? (
              <div className="copula-compare-box">
                <span className="k">Overall {country.name} rank</span>
                <span className="v">Top {formatCompactPercent(evalData.compositeTopPct)}</span>

                <span className="k">Standing inside the 1%</span>
                <span className="v accent">
                  {evalData.isOnePercent
                    ? `Top ${formatCompactPercent(insideEval.compositeInsideTopPct)} of 1%ers`
                    : 'Evicted'}
                </span>

                <span className="k">1 in N adults in {country.name}</span>
                <span className="v">
                  {formatOneInX(Math.max(1e-7, evalData.compositeTopPct / 100))}
                </span>
              </div>
            ) : (
              <div className="copula-compare-box">
                <span className="k">Naive Income × Height</span>
                <span className="v">{formatProbability(evalData.incHtNaiveProb)}</span>

                <span className="k">
                  Correlated (r = {evalData.correlations.rIncHt >= 0 ? '+' : ''}
                  {evalData.correlations.rIncHt.toFixed(2)})
                </span>
                <span className="v accent">
                  {formatProbability(evalData.incHtCopulaProb)} (
                  {formatOneInX(evalData.incHtCopulaProb)})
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
            )}
          </div>
        </div>

        {/* ARCHETYPE DIAGNOSIS + DOLLAR VALUE OF GETTING LEAN + GEO PASSPORT */}
        <div className="archetype-strip" id="archetype-strip">
          <div className="archetype-top">
            <div className="archetype-name">
              <span className="archetype-tag">Archetype</span>
              <span id="archetype-title">{archetype.title}</span>
            </div>
            <span style={{ fontSize: 12.5, opacity: 0.8 }} className="tabular">
              {geoSummary.top1Count > 0
                ? `Top 1% in ${geoSummary.top1Count}/${geoSummary.totalCountries} countries${
                    geoSummary.richestTop1Name
                      ? ` · Richest: ${geoSummary.richestTop1Name}`
                      : ''
                  }`
                : `Top 1% in 0/${geoSummary.totalCountries} countries`}
            </span>
          </div>
          <div className="archetype-roast">{archetype.roast}</div>

          <div className="lever-meta tabular">
            <span className="lever-pill">
              Carry: <strong>{levers.carry.label}</strong> (
              {levers.carry.z >= 0 ? '+' : ''}
              {levers.carry.z.toFixed(1)}σ) · Drag:{' '}
              <strong>{levers.bottleneck.label}</strong> (
              {levers.bottleneck.z >= 0 ? '+' : ''}
              {levers.bottleneck.z.toFixed(1)}σ)
            </span>

            {!insideMode && !evalData.isOnePercent && (
              <span className="lever-savings" id="lean-value-lever">
                {leanSavingsDisplay ? (
                  <>
                    Reaching BMI {levers.optimalBmi} saves {leanSavingsDisplay}
                    {levers.leanSavingsPct ? ` (−${levers.leanSavingsPct}%)` : ''} on
                    your 1% target
                  </>
                ) : levers.alreadyMaxedPhysique ? (
                  <>
                    Physique maxed (Top {formatCompactPercent(evalData.physiqueNatTopPct)}
                    ) — strictly an income game
                  </>
                ) : null}
              </span>
            )}
          </div>
        </div>

        {/* LOCKED INSIDE-1% TEASER: Visible curiosity hook while outside Top 1% */}
        {!insideMode && !evalData.isOnePercent && (
          <div className="locked-teaser-strip" id="inside-1pct-locked-strip">
            <span className="locked-teaser-left">
              <LockIcon size={14} />
              <span>
                <strong>Inside the 1% Club</strong> — Reach Top 1% in {country.name} to
                unlock rankings strictly among 1%ers.
              </span>
            </span>
            <button
              type="button"
              className="locked-preview-btn"
              id="btn-preview-1pct-club"
              onClick={onSimulateOnePercent}
            >
              Preview a 1%er
            </button>
          </div>
        )}

        {/* UNLOCKED LINK STRIP: Appears as soon as you reach Top 1% on main view */}
        {!insideMode && evalData.isOnePercent && (
          <div className="unlock-strip" id="inside-1pct-unlock-banner">
            <div className="unlock-strip-copy">
              <strong>New view unlocked:</strong> You’re in the Top 1% (Top{' '}
              {formatCompactPercent(insideEval.compositeInsideTopPct)} of 1%ers). Want to
              see all these cards ranked strictly <strong>inside the 1%</strong>?
            </div>
            <a
              href="#inside-1pct"
              id="link-card-inside-1pct"
              className="unlock-link-btn"
              onClick={(e) => {
                e.preventDefault();
                onEnterInsideMode();
              }}
            >
              See where I rank inside the 1% <ChevronRightIcon size={14} />
            </a>
          </div>
        )}

        {/* EVICTED BANNER: Appears if user edited stats below 1% while in Inside-1% mode */}
        {insideMode && !evalData.isOnePercent && (
          <div
            className="unlock-strip"
            style={{
              borderColor: 'rgba(255,142,114,0.4)',
              background: 'rgba(255,142,114,0.12)',
            }}
          >
            <div className="unlock-strip-copy" style={{ color: '#ffe5de' }}>
              <strong style={{ color: '#ff8e72' }}>Evicted from the 1%:</strong> Your
              edited stats dropped outside the Top 1% of {country.name}.
            </div>
            <a
              href="#all"
              className="unlock-link-btn"
              style={{ background: '#ff8e72', color: '#211215' }}
              onClick={(e) => {
                e.preventDefault();
                onExitInsideMode();
              }}
            >
              Back to all adults
            </a>
          </div>
        )}

        <div className="card-footer">
          <span className="tabular">
            {insideMode ? (
              !evalData.isOnePercent ? (
                <>
                  Need{' '}
                  <strong style={{ color: '#ff8e72' }}>
                    {reqTop1Display ?? 'higher stats'}
                  </strong>{' '}
                  just to re-enter the {country.name} Top 1%.
                </>
              ) : insideEval.isTopOneOfOne ? (
                <>
                  <strong style={{ color: '#d4fb8c' }}>Top 0.01% secured.</strong> You
                  outrank {(100 - insideEval.compositeInsideTopPct).toFixed(2)}% of{' '}
                  {country.name} Top 1%ers.
                </>
              ) : reqTop001Display ? (
                <>
                  To reach the <strong>Top 1% of the 1% (0.01%)</strong> at your height
                  &amp; BMI, you need{' '}
                  <strong style={{ color: '#f5d37a' }}>{reqTop001Display}</strong>.
                </>
              ) : (
                <>
                  Cracking the Top 0.01% requires improving height/BMI leverage or
                  relocating.
                </>
              )
            ) : evalData.isOnePercent ? (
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
            {insideMode && <span className="cohort-tag">Inside 1%</span>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="dark-switch" role="group" aria-label="Income comparison cohort">
              <button
                type="button"
                id="btn-peer-all"
                className={profile.incomePeerMode === 'all' ? 'active' : ''}
                onClick={() => onUpdateProfile({ incomePeerMode: 'all' as IncomePeerMode })}
              >
                All adults
              </button>
              <button
                type="button"
                id="btn-peer-age"
                className={profile.incomePeerMode === 'age' ? 'active' : ''}
                onClick={() => onUpdateProfile({ incomePeerMode: 'age' as IncomePeerMode })}
              >
                Age {evalData.incomeAgeBandLabel}
              </button>
            </div>

            <span style={{ fontSize: 13, color: '#9ec0b0', fontWeight: 560 }}>
              {insideMode
                ? `Top 1% of 1% starts at ${formatMoney(
                    usdMonthlyToDisplayAmount(insideEval.incomeTop001UsdMo, profile, country),
                    currSym,
                    profile.incomePeriod
                  )}`
                : evalData.incomeNatTopPct <= 1
                ? 'Top 1% income cleared'
                : `Top 1% starts at ${formatMoney(
                    usdMonthlyToDisplayAmount(evalData.incomeTop1UsdMo, profile, country),
                    currSym,
                    profile.incomePeriod
                  )}`}
            </span>
          </div>
        </div>

        <div className="card-split card-split-divider">
          <div>
            <p className="metric">{incNatLabel.full}</p>
            <div className="metric-sub">
              <FlagIcon code={country.code} name={country.name} />
              <span>
                {insideMode
                  ? `of Top 1%ers in ${country.name}`
                  : profile.incomePeerMode === 'age'
                  ? `of ${sexWord} aged ${evalData.incomeAgeBandLabel} in ${country.name}`
                  : `of adults in ${country.name}`}
              </span>
            </div>
            <BillsSlider
              percentile01={activeIncomeNatPct}
              ariaLabel={
                insideMode
                  ? 'National income percentile inside Top 1%'
                  : 'National income percentile'
              }
              onSlidePercentile={handleSlideNationalIncome}
            />
          </div>

          <div>
            <p className="metric">{incWorldLabel.full}</p>
            <div className="metric-sub">
              <GlobeIcon />
              <span>{insideMode ? 'Worldwide 1%' : 'Worldwide'}</span>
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
              percentile01={activeIncomeWorldPct}
              ariaLabel={
                insideMode
                  ? 'Worldwide income percentile inside Top 1%'
                  : 'Worldwide income percentile'
              }
              onSlidePercentile={handleSlideWorldIncome}
            />
          </div>
        </div>

        <div className="card-footer">
          <span className="tabular">
            <span className="highlight-num">{refMult.toFixed(1)}×</span> the median{' '}
            {insideMode ? 'income of ' : 'pay of '}
            <span className="highlight-num">
              {formatMoney(refMedianDisp, currSym, profile.incomePeriod)}
            </span>{' '}
            {insideMode
              ? `among ${country.name} Top 1%ers`
              : `for ${sexWord} aged ${evalData.incomeAgeBandLabel}`}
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
              {insideMode && <span className="cohort-tag">Inside 1%</span>}
            </div>
          </div>

          <p className="metric">{htNatLabel.full}</p>
          <div className="metric-sub">
            <FlagIcon code={country.code} name={country.name} />
            <span>
              {insideMode
                ? `of Top 1% ${sexWord} in ${country.name}`
                : `of ${sexWord} in ${country.name}`}
            </span>
          </div>

          <div className="ruler-bar" aria-hidden="true">
            <div
              className="ruler-fill"
              style={{ width: `${Math.min(100, Math.max(2, activeHeightNatPct * 100))}%` }}
            />
            <div className="ruler-ticks" />
          </div>

          <div className="world-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <GlobeIcon /> {insideMode ? 'Worldwide 1%' : 'Worldwide'}
            </span>
            <strong>{htWorldLabel.full}</strong>
          </div>
        </div>

        <div className="card-footer">
          <span>
            <span className="accent-strong">{heightDiffText}</span> the{' '}
            {insideMode ? 'Top 1% avg of ' : 'average of '}
            <span className="accent-strong">
              {formatHeight(refHeightMeanCm, profile.heightUnit)}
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
              {insideMode && <span className="cohort-tag">Inside 1%</span>}
            </div>
          </div>

          <p className="metric">{bmiNatDisplay}</p>
          <div className="metric-sub">
            <FlagIcon code={country.code} name={country.name} />
            <span>
              {insideMode
                ? `of Top 1% ${sexWord} in ${country.name} by BMI`
                : `of ${sexWord} in ${country.name} by BMI`}
            </span>
          </div>

          <BarbellViz bmiCdf={activeBmiNatCdf} />

          <div className="world-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <GlobeIcon /> {insideMode ? 'Worldwide 1%' : 'Worldwide'}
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
              {insideMode ? 'Physique inside 1%: ' : 'Physique rank: '}
              <strong>Top {formatCompactPercent(activePhysiqueTopPct)}</strong> ·{' '}
              {insideMode ? '1% est. median ' : 'Est. median '}
              {(insideMode ? insideEval.bmiInsideMedian : evalData.bmiNatMedian).toFixed(1)}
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
            {insideMode && <span className="cohort-tag">Inside 1%</span>}
          </div>
        </div>

        <div className="card-split card-split-divider">
          <div>
            <p className="metric">{(relShare * 100).toFixed(1)}%</p>
            <div className="metric-sub">
              <span>
                {insideMode
                  ? `of Top 1% peers ${evalData.relationship.statusLabel}`
                  : evalData.relationship.statusLabel}
              </span>
            </div>
            <HeartsRow share01={relShare} />
          </div>

          <div className="rel-legend">
            {[
              { key: 'never', label: 'Never married', val: relNever },
              { key: 'now', label: 'Married', val: relMarried },
              { key: 'before', label: 'Previously married', val: relPrev },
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
            {insideMode ? 'Among Top 1% ' : 'Yours is the '}
            {insideMode ? (
              <>
                {sexWord} aged {evalData.relationship.bracket.label} in {country.name},
                yours is the <span className="accent-strong">{relMostCommon}</span>{' '}
                status.
              </>
            ) : (
              <>
                <span className="accent-strong">{relMostCommon}</span> status for{' '}
                {sexWord} aged {evalData.relationship.bracket.label} in {country.name}.
              </>
            )}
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
