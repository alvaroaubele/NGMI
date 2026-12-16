import React, { useMemo, useState } from 'react';
import { COUNTRIES, type Region } from '../data/countries';
import {
  evaluateProfileForCountry,
  formatCompactPercent,
  formatTopOrBottom,
  type FullEvaluation,
  type UserProfile,
} from '../math/statistics';
import { FlagIcon, GlobeIcon, SearchIcon, SparkIcon } from './Icons';

interface CountriesSectionProps {
  profile: UserProfile;
  currentEval: FullEvaluation;
  onSelectCountry: (code: string) => void;
  onApplyMinTop1Income: () => void;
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
  onSelectCountry,
  onApplyMinTop1Income,
}) => {
  const [region, setRegion] = useState<'All' | Region>('All');
  const [onlyTop1, setOnlyTop1] = useState(false);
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

  const bestCountryRow = useMemo(
    () => [...allRows].sort((a, b) => a.compositeTopPct - b.compositeTopPct)[0],
    [allRows]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allRows.filter((row) => {
      if (row.country.code === currentEval.country.code) return false;
      if (onlyTop1 && !row.isOnePercent) return false;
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
  }, [allRows, currentEval.country.code, onlyTop1, region, search, sortKey, sortAsc]);

  const visibleRows =
    expanded || search.trim().length > 0 || onlyTop1
      ? filteredRows
      : filteredRows.slice(0, 7);
  const remainingCount = Math.max(0, filteredRows.length - visibleRows.length);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const renderRow = (row: FullEvaluation, isCurrent: boolean) => {
    const inc = formatTopOrBottom(row.incomeNatPct);
    const ht = formatTopOrBottom(row.heightNatPct);
    const bmiLower = row.bmiNatCdf <= 0.5;
    const bmiLabel = bmiLower
      ? `Lowest ${formatCompactPercent(row.bmiNatCdf * 100)}`
      : `Highest ${formatCompactPercent((1 - row.bmiNatCdf) * 100)}`;
    const statusPct = Math.round(row.relationship.sameStatusShare * 100);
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
          {row.isOnePercent ? (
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
          <span className={`stat-pill ${row.physiqueNatPct >= 0.5 ? 'pos' : 'neg'}`}>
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

  // Ring progress for number of countries where user is Top 1%
  const top1Count = top1Countries.length;
  const ringFrac = Math.min(1, top1Count / COUNTRIES.length);
  const ringCircumference = 2 * Math.PI * 22;

  return (
    <>
      {/* Escape Plan / Geo-Arbitrage Banner (mirrors promo card geometry) */}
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
                stroke={top1Count > 0 ? '#d4fb8c' : '#ff8e72'}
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
                {top1Count}
              </text>
            </svg>
          </div>

          <div className="escape-copy">
            <h3>
              {currentEval.isOnePercent ? (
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
              {top1Count > 0
                ? `Your current build already hits the correlated Top 1% in ${top1Count} of ${COUNTRIES.length} countries (best: ${bestCountryRow.country.name}, Top ${formatCompactPercent(bestCountryRow.compositeTopPct)}).`
                : `You are currently Top 1% in 0 of ${COUNTRIES.length} countries (closest: ${bestCountryRow.country.name} at Top ${formatCompactPercent(bestCountryRow.compositeTopPct)}).`}
            </p>
          </div>
        </div>

        <div className="escape-actions">
          {!currentEval.isOnePercent && currentEval.requiredIncomeForTop1UsdMo !== null && (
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
          <h2>Where would you actually make it?</h2>
        </div>

        <div className="countries-controls">
          <div className="region-pills" role="tablist" aria-label="Filter by region">
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={region === r && !onlyTop1}
                className={`region-pill ${region === r && !onlyTop1 ? 'active' : ''}`}
                onClick={() => {
                  setRegion(r);
                  setOnlyTop1(false);
                }}
              >
                {r}
              </button>
            ))}
            {top1Count > 0 && (
              <button
                type="button"
                className={`region-pill only1-pill ${onlyTop1 ? 'active' : ''}`}
                onClick={() => setOnlyTop1((v) => !v)}
              >
                Top 1% only ({top1Count})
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
                  1% Verdict {sortKey === 'composite' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('income')}>
                  Income {sortKey === 'income' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('height')}>
                  Height {sortKey === 'height' ? (sortAsc ? '↑' : '↓') : ''}
                </th>
                <th onClick={() => handleSort('bmi')}>
                  BMI {sortKey === 'bmi' ? (sortAsc ? '↑' : '↓') : ''}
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
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: '24px' }}>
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
