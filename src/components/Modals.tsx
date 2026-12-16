import React, { useEffect } from 'react';
import { WORLD_BENCHMARK } from '../data/countries';
import {
  BMI_BANDS,
  formatCompactPercent,
  formatHeight,
  formatMoney,
  formatOneInX,
  formatProbability,
  type FullEvaluation,
  usdMonthlyToDisplayAmount,
  type UserProfile,
  WEIGHT_PRESETS,
  type WeightPresetId,
  type WorldIncomeMode,
} from '../math/statistics';
import { CloseIcon } from './Icons';
import type { DetailModalKind } from './ResultCards';

export type GlobalModalKind = DetailModalKind | 'privacy' | 'sources' | 'share';

interface ModalsProps {
  modal: GlobalModalKind;
  profile: UserProfile;
  evalData: FullEvaluation;
  onClose: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
}

const ModalFrame: React.FC<{
  title: string;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, wide = false, onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-card ${wide ? 'wide' : ''}`}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close modal"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

function corrColor(val: number): { bg: string; color: string } {
  if (val >= 0.99) return { bg: '#172c23', color: '#ffffff' };
  if (val >= 0.2) return { bg: '#cdebd2', color: '#144d30' };
  if (val >= 0.08) return { bg: '#e6f5dc', color: '#1c5837' };
  if (val >= 0) return { bg: '#f2f4ec', color: '#455047' };
  return { bg: '#ffe6df', color: '#9a3526' };
}

export const Modals: React.FC<ModalsProps> = ({
  modal,
  profile,
  evalData,
  onClose,
  onUpdateProfile,
}) => {
  if (!modal || modal === 'share') return null;

  const { country } = evalData;
  const sexWord = profile.sex === 'm' ? 'men' : 'women';
  const currSym = profile.incomeCurrency === 'USD' ? '$' : country.currency.symbol;

  if (modal === 'verdict') {
    const { correlations, weights } = evalData;
    const w = weights.weights;
    const zRows = [
      {
        label: 'Income',
        weight: w[0],
        topPct: evalData.incomeNatTopPct,
        z: evalData.incomeNatZ,
      },
      {
        label: 'Height',
        weight: w[1],
        topPct: evalData.heightNatTopPct,
        z: evalData.heightNatZ,
      },
      {
        label: 'Physique (BMI)',
        weight: w[2],
        topPct: evalData.physiqueNatTopPct,
        z: evalData.physiqueNatZ,
      },
      {
        label: 'Status',
        weight: w[3],
        topPct: (1 - evalData.relationship.percentile) * 100,
        z: evalData.relationship.z,
      },
    ];

    return (
      <ModalFrame title="The 1% Math & Correlations" wide onClose={onClose}>
        <div className="field-head" style={{ marginBottom: 14 }}>
          <span style={{ fontWeight: 650, fontSize: 15 }}>Composite weighting model</span>
          <div className="switch">
            {Object.values(WEIGHT_PRESETS).map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={profile.weightPreset === preset.id ? 'active' : ''}
                onClick={() =>
                  onUpdateProfile({ weightPreset: preset.id as WeightPresetId })
                }
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`modal-highlight ${evalData.isOnePercent ? '' : 'danger'}`}>
          <span>
            {evalData.isOnePercent
              ? `Top 1% Cleared in ${country.name}`
              : `Outside Top 1% in ${country.name} (${evalData.sigmaGapToOnePercent.toFixed(2)}σ short)`}
          </span>
          <span className="tabular">
            Correlated: Top {formatCompactPercent(evalData.compositeTopPct)} · Naive:{' '}
            Top {formatCompactPercent(evalData.naiveCompositeTopPct)}
          </span>
        </div>

        <table className="modal-table">
          <thead>
            <tr>
              <th>Metric</th>
              <th>Weight</th>
              <th>National Rank</th>
              <th>Z-Score</th>
              <th>Weighted Contribution</th>
            </tr>
          </thead>
          <tbody>
            {zRows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                <td>{Math.round(row.weight * 100)}%</td>
                <td>Top {formatCompactPercent(row.topPct)}</td>
                <td>
                  {row.z >= 0 ? '+' : ''}
                  {row.z.toFixed(2)}σ
                </td>
                <td>
                  {row.weight * row.z >= 0 ? '+' : ''}
                  {(row.weight * row.z).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 style={{ margin: '18px 0 6px', fontSize: 16, fontWeight: 740 }}>
          Naive multiplication vs. Gaussian Copula ({country.name})
        </h3>
        <table className="modal-table">
          <thead>
            <tr>
              <th>Joint Condition</th>
              <th>Naive (Independent)</th>
              <th>Correlated Copula</th>
              <th>Correlation Lift</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Income &amp; Height simultaneously</td>
              <td>{formatProbability(evalData.incHtNaiveProb)}</td>
              <td>
                <strong>{formatProbability(evalData.incHtCopulaProb)}</strong> (
                {formatOneInX(evalData.incHtCopulaProb)})
              </td>
              <td>{evalData.incHtLift.toFixed(2)}×</td>
            </tr>
            <tr>
              <td>All active dimensions simultaneously</td>
              <td>{formatProbability(evalData.allNaiveProb)}</td>
              <td>
                <strong>{formatProbability(evalData.allCopulaProb)}</strong> (
                {formatOneInX(evalData.allCopulaProb)})
              </td>
              <td>{evalData.allLift.toFixed(2)}×</td>
            </tr>
          </tbody>
        </table>

        <h3 style={{ margin: '18px 0 6px', fontSize: 16, fontWeight: 740 }}>
          Country correlation matrix R ({country.name} · {sexWord}, age {profile.age})
        </h3>
        <div className="corr-grid">
          <div />
          {correlations.labels.map((lbl) => (
            <div key={lbl} className="corr-head">
              {lbl}
            </div>
          ))}
          {correlations.matrix.map((row, rIdx) => (
            <React.Fragment key={correlations.labels[rIdx]}>
              <div className="corr-row-label">{correlations.labels[rIdx]}</div>
              {row.map((val, cIdx) => {
                const style = corrColor(val);
                return (
                  <div
                    key={cIdx}
                    className="corr-cell"
                    style={{ background: style.bg, color: style.color }}
                  >
                    {val >= 0 && val < 0.999 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>

        <p className="modal-note">
          <strong>Why correlation matters:</strong> Multiplying independent percentiles
          (e.g., 1% salary × 1% height = 0.01%) ignores that taller adults earn more,
          and higher earners in wealthy nations are leaner and more likely to be
          partnered. YNGMI normalizes each marginal to Z ~ N(0,1) and divides the
          weighted sum by the true correlated standard deviation{' '}
          <code>σ_corr = √(wᵀRw) = {evalData.sigmaCorrelated.toFixed(3)}</code> (vs{' '}
          <code>σ_naive = {evalData.sigmaNaive.toFixed(3)}</code>), guaranteeing that{' '}
          <strong>exactly 1.0% of adults in {country.name}</strong> clear the Top 1%
          verdict. Joint tail rarity is integrated via Genz’s (1992) Cholesky QMC
          copula algorithm.
        </p>
        <p className="modal-note">{correlations.regimeNote}</p>
      </ModalFrame>
    );
  }

  if (modal === 'income') {
    const worldKnots =
      profile.worldMode === 'ppp'
        ? WORLD_BENCHMARK.incomePppUsdMo
        : WORLD_BENCHMARK.incomeNominalUsdMo;

    const tiers = [
      { label: 'Median', idx: 2 },
      { label: 'Top 25%', idx: 3 },
      { label: 'Top 10%', idx: 4 },
      { label: 'Top 5%', idx: 5 },
      { label: 'Top 1%', idx: 6 },
    ];

    const top1Display = usdMonthlyToDisplayAmount(
      country.incomeUsdMo[6],
      profile,
      country
    );
    const gapDisplay = usdMonthlyToDisplayAmount(
      evalData.incomeGapToTop1UsdMo,
      profile,
      country
    );
    const maxBandUsd = Math.max(...evalData.incomeAgeBands.map((b) => b.usdMo));

    return (
      <ModalFrame title="Income details" onClose={onClose}>
        <div className="field-head" style={{ marginBottom: 14 }}>
          <span style={{ fontWeight: 650, fontSize: 15 }}>World comparison</span>
          <div className="switch">
            <button
              type="button"
              className={profile.worldMode === 'ppp' ? 'active' : ''}
              onClick={() => onUpdateProfile({ worldMode: 'ppp' as WorldIncomeMode })}
            >
              Price-adjusted
            </button>
            <button
              type="button"
              className={profile.worldMode === 'nominal' ? 'active' : ''}
              onClick={() =>
                onUpdateProfile({ worldMode: 'nominal' as WorldIncomeMode })
              }
            >
              Nominal
            </button>
          </div>
        </div>

        <div
          className={`modal-highlight ${
            evalData.incomeNatTopPct <= 1 ? '' : 'danger'
          }`}
        >
          <span>Top 1% income in {country.name}</span>
          <span className="tabular">
            {formatMoney(top1Display, currSym, profile.incomePeriod)}{' '}
            {evalData.incomeGapToTop1UsdMo > 0
              ? `(+${formatMoney(gapDisplay, currSym)})`
              : '(Cleared)'}
          </span>
        </div>

        <table className="modal-table">
          <thead>
            <tr>
              <th>
                {profile.incomeCurrency}/{profile.incomePeriod === 'yearly' ? 'yr' : 'mo'}
              </th>
              <th>{country.name}</th>
              <th>World ({profile.worldMode === 'ppp' ? 'PPP' : 'Nominal'})</th>
            </tr>
          </thead>
          <tbody>
            {tiers.map((t) => {
              const cVal = usdMonthlyToDisplayAmount(
                country.incomeUsdMo[t.idx],
                profile,
                country
              );
              const wValUsd =
                profile.worldMode === 'ppp'
                  ? worldKnots[t.idx] * country.currency.priceLevel
                  : worldKnots[t.idx];
              const wVal = usdMonthlyToDisplayAmount(wValUsd, profile, country);
              return (
                <tr key={t.label}>
                  <td>{t.label}</td>
                  <td>{formatMoney(cVal, currSym)}</td>
                  <td>{formatMoney(wVal, currSym)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <p className="modal-note">
          At US price levels, your income has the purchasing power of{' '}
          <strong>
            {formatMoney(
              profile.incomePeriod === 'yearly'
                ? evalData.incomePppUsdMonthly * 12
                : evalData.incomePppUsdMonthly,
              '$',
              profile.incomePeriod
            )}
          </strong>
          . WID counts all pre-tax adult income (including employer pension
          contributions and capital income split between partners), with a Pareto
          upper tail above P99.
        </p>

        <details style={{ marginTop: 14 }}>
          <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 15 }}>
            Median {profile.incomePeriod} pay by age ({sexWord})
          </summary>
          <div className="age-bars">
            {evalData.incomeAgeBands.map((band) => {
              const val = usdMonthlyToDisplayAmount(band.usdMo, profile, country);
              return (
                <div
                  key={band.label}
                  className={`age-bar-row ${band.isUser ? 'user green' : ''}`}
                >
                  <span>{band.label}</span>
                  <div className="age-bar-track">
                    <div
                      className="age-bar-fill"
                      style={{ width: `${(band.usdMo / maxBandUsd) * 100}%` }}
                    />
                  </div>
                  <span style={{ textAlign: 'right' }}>
                    {formatMoney(val, currSym)}
                  </span>
                </div>
              );
            })}
          </div>
        </details>
      </ModalFrame>
    );
  }

  if (modal === 'height') {
    const birthYear = Math.max(1945, Math.min(2008, 2026 - profile.age));
    const worldMean =
      profile.sex === 'm' ? WORLD_BENCHMARK.heightCm.m : WORLD_BENCHMARK.heightCm.f;
    const natDiff = profile.heightCm - evalData.heightCohortMeanCm;
    const worldDiff = profile.heightCm - worldMean;
    const fmtDiff = (cm: number) =>
      profile.heightUnit === 'ft'
        ? `${cm >= 0 ? '+' : '−'}${Math.abs(cm / 2.54).toFixed(1)} in`
        : `${cm >= 0 ? '+' : '−'}${Math.abs(cm).toFixed(1)} cm`;

    return (
      <ModalFrame title="Height details" onClose={onClose}>
        <div
          className={`modal-highlight ${
            evalData.heightNatTopPct <= 1 ? '' : 'danger'
          }`}
        >
          <span>Top 1% height for {sexWord} in {country.name}</span>
          <span className="tabular">
            {formatHeight(evalData.heightTop1Cm, profile.heightUnit)}
          </span>
        </div>

        <p style={{ margin: '0 0 12px', fontWeight: 680 }}>
          Average height for {sexWord} born around {birthYear}
        </p>

        <table className="modal-table">
          <thead>
            <tr>
              <th>Group</th>
              <th>Average</th>
              <th>Your difference</th>
              <th>Rank</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{country.name}</td>
              <td>{formatHeight(evalData.heightCohortMeanCm, profile.heightUnit)}</td>
              <td>{fmtDiff(natDiff)}</td>
              <td>Top {formatCompactPercent(evalData.heightNatTopPct)}</td>
            </tr>
            <tr>
              <td>World</td>
              <td>{formatHeight(worldMean, profile.heightUnit)}</td>
              <td>{fmtDiff(worldDiff)}</td>
              <td>Top {formatCompactPercent(evalData.heightWorldTopPct)}</td>
            </tr>
          </tbody>
        </table>

        <p className="modal-note">
          Based on NCD-RisC adult cohort height averages with a pooled normal spread
          (σ = {profile.sex === 'm' ? '7.0 cm' : '6.4 cm'}). In the 1% composite,
          height is correlated with income at{' '}
          <strong>r = +{evalData.correlations.rIncHt.toFixed(2)}</strong> for{' '}
          {country.name}.
        </p>
      </ModalFrame>
    );
  }

  if (modal === 'weight') {
    const userBandIdx = BMI_BANDS.findIndex(
      (b) => evalData.bmi >= b.min && evalData.bmi < b.max
    );

    return (
      <ModalFrame title="Weight & physique details" onClose={onClose}>
        <div className="modal-highlight">
          <span>
            BMI {evalData.bmi.toFixed(1)} · {evalData.bmiCategory}
          </span>
          <span className="tabular">
            Physique rank: Top {formatCompactPercent(evalData.physiqueNatTopPct)}
          </span>
        </div>

        <table className="modal-table">
          <thead>
            <tr>
              <th>BMI range</th>
              <th>{country.name}</th>
              <th>World</th>
            </tr>
          </thead>
          <tbody>
            {BMI_BANDS.map((band, idx) => (
              <tr key={band.label} className={idx === userBandIdx ? 'active-band' : ''}>
                <td>
                  {band.label}{' '}
                  {idx === userBandIdx && (
                    <span className="you-badge" style={{ marginLeft: 6 }}>
                      You
                    </span>
                  )}
                </td>
                <td>{(evalData.bmiNatBands[idx] * 100).toFixed(1)}%</td>
                <td>{(evalData.bmiWorldBands[idx] * 100).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="modal-note">
          While raw BMI rank shows where you sit from lowest to highest BMI, the{' '}
          <strong>1% Physique Score</strong> ranks how close your BMI is to the
          healthy athletic optimum (~{profile.sex === 'm' ? '22.4' : '21.0'}) relative
          to your country’s empirical BMI distribution — so being severely underweight
          doesn’t game the 1% score. In {country.name}, the income-physique
          correlation is{' '}
          <strong>
            r = {evalData.correlations.rIncBmi >= 0 ? '+' : ''}
            {evalData.correlations.rIncBmi.toFixed(2)}
          </strong>
          .
        </p>
      </ModalFrame>
    );
  }

  if (modal === 'relationships') {
    const modeTitle =
      profile.marriage === 'now'
        ? 'Currently married by age'
        : profile.marriage === 'before'
        ? 'Previously married by age'
        : 'Never married by age';

    return (
      <ModalFrame title="Relationships details" onClose={onClose}>
        <p style={{ margin: '0 0 4px', fontWeight: 720, fontSize: 16 }}>{modeTitle}</p>
        <p className="modal-note" style={{ marginTop: 0 }}>
          Demographic cohort distribution for {sexWord} in {country.name}.
        </p>

        <div className="age-bars">
          {evalData.relationship.allBrackets.map((b) => {
            const share =
              profile.marriage === 'now'
                ? b.married
                : profile.marriage === 'before'
                ? b.previously
                : b.never;
            return (
              <div key={b.label} className={`age-bar-row ${b.isUser ? 'user' : ''}`}>
                <span>{b.label}</span>
                <div className="age-bar-track">
                  <div
                    className="age-bar-fill"
                    style={{ width: `${Math.max(2, share * 100)}%` }}
                  />
                </div>
                <span style={{ textAlign: 'right' }}>{(share * 100).toFixed(1)}%</span>
              </div>
            );
          })}
        </div>

        <p className="modal-note">
          Source: {country.marriage.source}. In the composite 1% score, relationship
          stability is standardized within your exact age bracket (mean 0, SD 1) and
          correlated with income at{' '}
          <strong>r = +{evalData.correlations.rIncRel.toFixed(2)}</strong>.
        </p>
      </ModalFrame>
    );
  }

  if (modal === 'privacy') {
    return (
      <ModalFrame title="Your data is safe" onClose={onClose}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <strong>1. We don’t collect your answers</strong>
            <p className="modal-note" style={{ marginTop: 4 }}>
              Everything runs 100% locally in your browser. Your income, height,
              weight, and relationship history are never transmitted to any server or
              stored anywhere.
            </p>
          </div>
          <div>
            <strong>2. All datasets &amp; copula math run client-side</strong>
            <p className="modal-note" style={{ marginTop: 4 }}>
              All 100+ country distributions and the multivariate Gaussian copula
              solver execute directly on your device in under a millisecond.
            </p>
          </div>
          <div>
            <strong>3. Zero tracking, strict browser isolation</strong>
            <p className="modal-note" style={{ marginTop: 4 }}>
              No accounts, no cookies, no analytics, and a strict Content-Security-Policy
              that blocks outbound data connections (<code>connect-src &apos;none&apos;</code>).
              Only static web fonts and flag icons are loaded with{' '}
              <code>no-referrer</code>.
            </p>
          </div>
        </div>
      </ModalFrame>
    );
  }

  // modal === 'sources'
  return (
    <ModalFrame title="Methodology & data sources" wide onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p className="modal-note" style={{ marginTop: 0 }}>
          <strong>Income · adults 20+:</strong> Calibrated to World Inequality
          Database (WID 2025) pre-tax adult income percentiles, World Bank PPP price
          levels, and ILOSTAT age-sex pay curves, with a Pareto Type-I upper tail
          above P99.
        </p>
        <p className="modal-note" style={{ marginTop: 0 }}>
          <strong>Height:</strong> Calibrated to NCD-RisC birth-cohort height
          averages by country and sex, with pooled adult standard deviations (7.0 cm
          men, 6.4 cm women) and secular birth-year trends.
        </p>
        <p className="modal-note" style={{ marginTop: 0 }}>
          <strong>Weight · BMI &amp; Physique:</strong> Calibrated to NCD-RisC 2024
          country sex-specific BMI distributions across 7 standard WHO bands. The 1%
          physique score ranks distance to healthy athletic BMI against your country’s
          empirical BMI distribution.
        </p>
        <p className="modal-note" style={{ marginTop: 0 }}>
          <strong>Relationships:</strong> Calibrated to US Census ACS 2025 (B12002),
          India NFHS-5, and UN DESA World Marriage Data across 5-year age cohorts.
        </p>
        <p className="modal-note" style={{ marginTop: 0 }}>
          <strong>Correlation-Adjusted 1% Copula Model:</strong> Corrects naive
          percentile multiplication using empirical cross-trait correlations from labor
          and health economics: height-earnings premium (Persico et al. 2004; Case
          &amp; Paxson 2008), development-dependent income-BMI gradient reversal
          (McLaren 2007), and marriage-earnings selection (OECD / Pew). Composite
          variance is adjusted via <code>σ = √(wᵀRw)</code>, and joint tail survival
          probabilities are integrated via Genz’s (1992) Cholesky QMC algorithm.
        </p>
      </div>
    </ModalFrame>
  );
};
