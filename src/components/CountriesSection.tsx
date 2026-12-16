import React, { useMemo, useState } from 'react';
import { COUNTRIES, type Region } from '../data/countries';
import {
  evaluateInsideOnePercent,
  evaluateProfileForCountry,
  formatCompactPercent,
  formatTopOrBottom,
  type FullEvaluation,
  type InsideOnePercentEvaluation,
  type UserProfile,
} from '../math/statistics';
import { ChevronRightIcon, FlagIcon, GlobeIcon, SearchIcon, SparkIcon } from './Icons';

interface CountriesSectionProps {
  profile: UserProfile;
  currentEval: FullEvaluation;
  currentInsideEval: InsideOnePercentEvaluation;
  insideMode: boolean;
  onSelectCountry: (code: string) => void;
  onApplyMinTop1Income: () => void;
  onApplyMinTop001Income: () => void;
  onEnterInsideMode: () => void;
}

type SortKey = 'featured' | 'name' | 'composite' | 'income' | 'height' | 'bmi' | 'status';

const REGIONS: ('All' | Region)[] = [
  'All',
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Africa',
  'Oceania',
];

export const CountriesSection: React.FC<CountriesSectionProps> = ({
  profile,
  currentEval,
  currentInsideEval,
  insideMode,
  onSelectCountry,
  onApplyMinTop1Income,
  onApplyMinTop001Income,
  onEnterInsideMode,
}) => {
  const [region, setRegion] = useState<'All' | Region>('All');
  const [onlyTopTier, setOnlyTopTier] = useState(false);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('featured');
  const [sortAsc, setSortAsc] = useState(true);

  // Evaluate user's current USD income across all countries
  const allRows = useMemo(() => {
    const usdMo = currentEval.incomeUsdMonthly;
    return COUNTRIES.map((c) => evaluateProfileForCountry(profile, c, usdMo));
  }, [profile, currentEval.incomeUsdMonthly]);

  const top1Countries = useMemo(
    () =>
      allRows
        .filter((r) => r.isOnePercent)
        .sort((a, b) => a.compositeTopPct - b.compositeTopPct),
    [allRows]
  );

  const top001Countries = useMemo(
    () =>
      allRows
        .filter((r) => r.compositeTopPct <= 0.01)
        .sort((a, b) => a.compositeTopPct - b.compositeTopPct),
    [allRows]
  );

  const bestCountryRow = useMemo(
    () => [...allRows].sort((a, b) => a.compositeTopPct - b.compositeTopPct)[0],
    [allRows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allRows.filter((row) => {
      if (row.country.code === currentEval.country.code) return false;
      if (onlyTopTier) {
        if (insideMode && row.compositeTopPct > 0.01) return false;
        if (!insideMode && !row.isOnePercent) return false;
      }
      if (region !== 'All' && row.country.region !== region) return false;
      if (q && !row.country.name.toLowerCase().includes(q)) return false;
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'featured': {
          const fa = a.country.featuredRank ?? 999;
          const fb = b.country.featuredRank ?? 999;
          cmp = fa !== fb ? fa - fb : a.country.name.localeCompare(b.country.name);
          break;
        }
        case 'name':
          cmp = a.country.name.localeCompare(b.country.name);
          break;
        case 'composite':
          cmp = a.compositeTopPct - b.compositeTopPct;
          break;
        case 'income':
          cmp = b.incomeNatPct - a.incomeNatPct;
          break;
        case 'height':
          cmp = b.heightNatPct - a.heightNatPct;
          break;
        case 'bmi':
          cmp = a.bmiNatCdf - b.bmiNatCdf;
          break;
        case 'status':
          cmp = b.relationship.sameStatusShare - a.relationship.sameStatusShare;
          break;
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [
    allRows,
    currentEval.country.code,
    onlyTopTier,
    insideMode,
    region,
    search,
    sortKey,
    sortAsc,
  ]);

  const visibleRows =
    expanded || search.trim().length > 0 || onlyTopTier
      ? filteredRows
      : filteredRows.slice(0, 7);
  const remainingCount = Math.max(0, filteredRows.length - visibleRows.length);

  // Compute conditional Inside-1% details lazily for visible rows only when insideMode is active
  const visibleInsideMap = useMemo(() => {
    if (!insideMode) return null;
    const map = new Map<string, InsideOnePercentEvaluation>();
    map.set(currentEval.country.code, currentInsideEval);
    for (const row of visibleRows) {
      map.set(row.country.code, evaluateInsideOnePercent(profile, row));
    }
    return map;
  }, [insideMode, currentEval.country.code, currentInsideEval, visibleRows, profile]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const renderRow = (row: FullEvaluation, isCurrent: boolean) => {
    const inside = visibleInsideMap?.get(row.country.code);

    const inc = formatTopOrBottom(
      insideMode && inside ? inside.incomeNatInsidePct : row.incomeNatPct
    );
    const ht = formatTopOrBottom(
      insideMode && inside ? inside.heightNatInsidePct : row.heightNatPct
    );
    const bmiCdfVal = insideMode && inside ? inside.bmiNatInsideCdf : row.bmiNatCdf;
    const bmiLower = bmiCdfVal <= 0.5;
    const bmiLabel = bmiLower
      ? `Lowest ${formatCompactPercent(bmiCdfVal * 100)}`
      : `Highest ${formatCompactPercent((1 - bmiCdfVal) * 100)}`;
    const physPct =
      insideMode && inside ? inside.physiqueNatInsidePct : row.physiqueNatPct;
    const statusPct = Math.round(
      (insideMode && inside
        ? inside.relInsideSameStatusShare
        : row.relationship.sameStatusShare) * 100
    );
    const statusGood = statusPct >= 40;

    return (
      <tr
        key={row.country.code}
        className={isCurrent ? 'you-row' : ''}
        onClick={() => onSelectCountry(row.country.code)}
        title={`Switch country to ${row.country.name}`}
      >
        <td>
          <div className="country-cell">
            <FlagIcon code={row.country.code} name={row.country.name} />
            <span>{row.country.name}</span>
            {isCurrent && <span className="you-badge">You</span>}
          </div>
        </td>
        <td>
          {insideMode ? (
            !row.isOnePercent ? (
              <span className="stat-pill neg">Outside 1%</span>
            ) : row.compositeTopPct <= 0.01 ? (
              <span className="stat-pill top001">
                Top {formatCompactPercent(row.compositeTopPct * 100)} · 0.01%
              </span>
            ) : (
              <span
                className={`stat-pill ${row.compositeTopPct * 100 <= 25 ? 'pos' : 'warn'}`}
              >
                {row.compositeTopPct * 100 <= 50
                  ? `Top ${formatCompactPercent(row.compositeTopPct * 100)} of 1%`
                  : `Bottom ${formatCompactPercent(100 - row.compositeTopPct * 100)} of 1%`}
              </span>
            )
          ) : row.isOnePercent ? (
            <span className="stat-pill onepct">
              Top {formatCompactPercent(row.compositeTopPct)} · 1%
            </span>
          ) : (
            <span
              className={`stat-pill ${row.compositeTopPct <= 10 ? 'warn' : 'neg'}`}
            >
              {row.compositeTopPct <= 50
                ? `Top ${formatCompactPercent(row.compositeTopPct)}`
                : `Bottom ${formatCompactPercent(100 - row.compositeTopPct)}`}
            </span>
          )}
        </td>
        <td>
          <span className={`stat-pill ${inc.isTop ? 'pos' : 'neg'}`}>{inc.full}</span>
        </td>
        <td>
          <span className={`stat-pill ${ht.isTop ? 'pos' : 'neg'}`}>{ht.full}</span>
        </td>
        <td>
          <span className={`stat-pill ${physPct >= 0.5 ? 'pos' : 'neg'}`}>
            {bmiLabel}
          </span>
        </td>
        <td>
          <div className="status-bar-cell">
            <div className="mini-track">
              <div
                className="mini-fill"
                style={{
                  width: `${Math.min(100, Math.max(4, statusPct))}%`,
                  background: statusGood ? '#278350' : '#cd503d',
                }}
              />
            </div>
            <span style={{ color: statusGood ? '#185b39' : '#9a3526', fontWeight: 680 }}>
              {statusPct}%
            </span>
          </div>
        </td>
      </tr>
    );
  };

  const top1Count = top1Countries.length;
  const top001Count = top001Countries.length;
  const ringCount = insideMode ? top001Count : top1Count;
  const ringFrac = Math.min(1, ringCount / COUNTRIES.length);
  const ringCircumference = 2 * Math.PI * 22;

  return (
    <>
      {/* Escape Plan / Geo-Arbitrage Banner */}
      <aside className="panel escape-banner" aria-label="1% Escape Plan">
        <div className="escape-left">
          <div className="escape-ring" aria-hidden="true">
            <svg width="56" height="56" viewBox="0 0 56 56">
              <circle
                cx="28"
                cy="28"
                r="22"
                fill="none"
                stroke="#2e3538"
                strokeWidth="4.5"
              />
              <circle
                cx="28"
                cy="28"
                r="22"
                fill="none"
                stroke={
                  insideMode
                    ? ringCount > 0
                      ? '#f5d37a'
                      : '#ff8e72'
                    : ringCount > 0
                    ? '#d4fb8c'
                    : '#ff8e72'
                }
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringCircumference * (1 - Math.max(0.05, ringFrac))}
                transform="rotate(-90 28 28)"
              />
              <text
                x="28"
                y="33"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="16"
                fontWeight="760"
                fontFamily="DM Sans, sans-serif"
              >
                {ringCount}
              </text>
            </svg>
          </div>

          <div className="escape-copy">
            <h3>
              {insideMode ? (
                currentInsideEval.isTopOneOfOne ? (
                  <>
                    You cleared the <em>0.01%</em> here.
                  </>
                ) : (
                  <>
                    Inside the 1%? Now chase the <em>0.01%.</em>
                  </>
                )
              ) : currentEval.isOnePercent ? (
                <>
                  You cleared the <em>1%</em> here.
                </>
              ) : top1Count > 0 ? (
                <>
                  Still over here — but <em>Top 1%</em> abroad.
                </>
              ) : (
                <>
                  Not in the 1%? See what it <em>takes.</em>
                </>
              )}
            </h3>
            <p>
              {insideMode
                ? top001Count > 0
                  ? `You hit the Top 1% of the 1% (0.01%) in ${top001Count} of ${COUNTRIES.length} countries (and Top 1% in ${top1Count}).`
                  : `You are Top 0.01% in 0 of ${COUNTRIES.length} countries (closest: ${bestCountryRow.country.name}, Top ${formatCompactPercent(
                      Math.min(100, bestCountryRow.compositeTopPct * 100)
                    )} of 1%ers).`
                : top1Count > 0
                ? `Your current build already hits the correlated Top 1% in ${top1Count} of ${COUNTRIES.length} countries (best: ${bestCountryRow.country.name}, Top ${formatCompactPercent(
                    bestCountryRow.compositeTopPct
                  )}).`
                : `You are currently Top 1% in 0 of ${COUNTRIES.length} countries (closest: ${bestCountryRow.country.name} at Top ${formatCompactPercent(
                    bestCountryRow.compositeTopPct
                  )}).`}
            </p>
          </div>
        </div>

        <div className="escape-actions">
          {!insideMode && currentEval.isOnePercent && (
            <a
              href="#inside-1pct"
              className="btn-dark-rect"
              style={{ textDecoration: 'none', background: '#171411', color: '#f5d37a' }}
              onClick={(e) => {
                e.preventDefault();
                onEnterInsideMode();
              }}
            >
              Inside the 1% <ChevronRightIcon size={14} />
            </a>
          )}
          {!insideMode &&
            !currentEval.isOnePercent &&
            currentEval.requiredIncomeForTop1UsdMo !== null && (
              <button
                type="button"
                className="btn-dark-rect"
                id="btn-snap-top1"
                onClick={onApplyMinTop1Income}
              >
                <SparkIcon />
                Set income to Top 1%
              </button>
            )}
          {insideMode &&
            !currentInsideEval.isTopOneOfOne &&
            currentInsideEval.requiredIncomeForTop001UsdMo !== null && (
              <button
                type="button"
                className="btn-dark-rect"
                id="btn-snap-top001"
                onClick={onApplyMinTop001Income}
              >
                <SparkIcon />
                Set income to Top 0.01%
              </button>
            )}
          <button
            type="button"
            className="btn-outline-pill"
            id="btn-teleport-best"
            onClick={() => onSelectCountry(bestCountryRow.country.code)}
          >
            <FlagIcon code={bestCountryRow.country.code} name={bestCountryRow.country.name} />
            Try {bestCountryRow.country.name}
          </button>
        </div>
      </aside>

      {/* Global Country Comparison Table */}
      <section className="panel countries-panel" aria-label="Compare other countries">
        <div className="countries-head">
          <GlobeIcon size={24} />
          <h2>
            {insideMode
              ? 'Where do you rank inside each country’s 1%?'
              : 'Where would you actually make it?'}
          </h2>
        </div>

        <div className="countries-controls">
          <div className="region-pills" role="tablist" aria-label="Filter by region">
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={region === r && !onlyTopTier}
                className={`region-pill ${region === r && !onlyTopTier ? 'active' : ''}`}
                onClick={() => {
                  setRegion(r);
                  setOnlyTopTier(false);
                }}
              >
                {r}
              </button>
            ))}
            {!insideMode && top1Count > 0 && (
              <button
                type="button"
                className={`region-pill only1-pill ${onlyTopTier ? 'active' : ''}`}
                onClick={() => setOnlyTopTier((v) => !v)}
              >
                Top 1% only ({top1Count})
              </button>
            )}
            {insideMode && top001Count > 0 && (
              <button
                type="button"
                className={`region-pill only1-pill ${onlyTopTier ? 'active' : ''}`}
                onClick={() => setOnlyTopTier((v) => !v)}
              >
                Top 0.01% only ({top001Count})
              </button>
            )}
          </div>

          <div className="table-search">
            <SearchIcon />
            <input
              type="text"
              maxLength={60}
              placeholder={`Search (${COUNTRIES.length - 1})`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search countries in table"
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="countries-table">
            <thead>
              <tr>
                <th onClick={() => handleSort('name')}>
                  Country {sortKey === 'name' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('composite')}>
                  {insideMode ? 'Inside 1% Rank' : '1% Verdict'}{' '}
                  {sortKey === 'composite' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('income')}>
                  {insideMode ? 'Income (1%)' : 'Income'}{' '}
                  {sortKey === 'income' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('height')}>
                  {insideMode ? 'Height (1%)' : 'Height'}{' '}
                  {sortKey === 'height' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('bmi')}>
                  {insideMode ? 'BMI (1%)' : 'BMI'}{' '}
                  {sortKey === 'bmi' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('status')}>
                  Same status {sortKey === 'status' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
              </tr>
            </thead>
            <tbody>
              {renderRow(currentEval, true)}
              {visibleRows.map((row) => renderRow(row, false))}
              {visibleRows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    style={{ textAlign: 'center', color: 'var(--muted)', padding: '24px' }}
                  >
                    No other countries match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {remainingCount > 0 && (
          <div className="show-more-wrap">
            <button
              type="button"
              className="show-more-btn"
              onClick={() => setExpanded(true)}
            >
              Show {remainingCount} more
            </button>
          </div>
        )}
      </section>
    </>
  );
};
