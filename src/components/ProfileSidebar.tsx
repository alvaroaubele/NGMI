import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, type CountryData } from '../data/countries';
import {
  cmToFtIn,
  formatHeight,
  type Period,
  type RelationChoice,
  type Sex,
  type UserProfile,
} from '../math/statistics';
import {
  ChevronsUpDownIcon,
  FlagIcon,
  LockIcon,
  ResetIcon,
  ShuffleIcon,
  SparkIcon,
} from './Icons';

interface ProfileSidebarProps {
  profile: UserProfile;
  country: CountryData;
  onChange: (next: Partial<UserProfile>) => void;
  onSelectCountry: (code: string) => void;
  onReset: () => void;
  onRandom: () => void;
  onSimulateOnePercent: () => void;
}

export const ProfileSidebar: React.FC<ProfileSidebarProps> = ({
  profile,
  country,
  onChange,
  onSelectCountry,
  onReset,
  onRandom,
  onSimulateOnePercent,
}) => {
  const [countryOpen, setCountryOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setCountryOpen(false);
      }
    };
    if (countryOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [countryOpen]);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    const sorted = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [countryQuery]);

  // Height conversion helpers
  const { ft, inches } = cmToFtIn(profile.heightCm);
  const weightDisplay =
    profile.weightUnit === 'lb'
      ? Number((profile.weightKg * 2.2046226).toFixed(1))
      : Number(profile.weightKg.toFixed(1));

  const handleIncomePeriodSwitch = (nextPeriod: Period) => {
    if (nextPeriod === profile.incomePeriod) return;
    const nextAmount =
      nextPeriod === 'yearly'
        ? Math.round(profile.incomeAmount * 12)
        : Math.round(profile.incomeAmount / 12);
    onChange({ incomePeriod: nextPeriod, incomeAmount: nextAmount });
  };

  const handleCurrencySwitch = (nextCurr: string) => {
    if (nextCurr === profile.incomeCurrency) return;
    let nextAmount = profile.incomeAmount;
    if (profile.incomeCurrency === 'USD' && nextCurr === country.currency.code) {
      nextAmount = Math.round(profile.incomeAmount * country.currency.fxPerUsd);
    } else if (profile.incomeCurrency === country.currency.code && nextCurr === 'USD') {
      nextAmount = Math.round(profile.incomeAmount / country.currency.fxPerUsd);
    }
    onChange({ incomeCurrency: nextCurr, incomeAmount: nextAmount });
  };

  const currencyOptions =
    country.currency.code === 'USD' ? ['USD'] : ['USD', country.currency.code];

  const fxConversionHint = useMemo(() => {
    if (country.currency.code === 'USD') return null;
    if (profile.incomeCurrency === 'USD') {
      const localVal = Math.round(profile.incomeAmount * country.currency.fxPerUsd);
      return `≈ ${country.currency.symbol}${localVal.toLocaleString('en-US')} / ${
        profile.incomePeriod === 'yearly' ? 'yr' : 'mo'
      }`;
    }
    const usdVal = Math.round(profile.incomeAmount / country.currency.fxPerUsd);
    return `≈ $${usdVal.toLocaleString('en-US')} / ${
      profile.incomePeriod === 'yearly' ? 'yr' : 'mo'
    }`;
  }, [country, profile.incomeAmount, profile.incomeCurrency, profile.incomePeriod]);

  const relOptions: { value: RelationChoice; label: string }[] = [
    { value: 'never', label: 'Never' },
    { value: 'before', label: 'Before' },
    { value: 'now', label: 'Now' },
  ];

  const formattedIncome = Number.isFinite(profile.incomeAmount)
    ? Math.round(profile.incomeAmount).toLocaleString('en-US')
    : '';

  return (
    <div>
      {/* Mobile compact bar */}
      <div className="mobile-summary">
        <div className="mobile-summary-text">
          {country.name} · {profile.age}yo {profile.sex === 'm' ? 'M' : 'F'} ·{' '}
          {formatHeight(profile.heightCm, profile.heightUnit)}
        </div>
        <button
          type="button"
          className="btn-outline-pill"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? 'Hide profile' : 'Edit profile'}
        </button>
      </div>

      <aside className={`panel sidebar ${mobileOpen ? '' : 'collapsed-mobile'}`}>
        <div className="sidebar-head">
          <h2>About you</h2>
          <button
            type="button"
            className="reset-btn"
            onClick={onReset}
            id="btn-reset-profile"
          >
            <ResetIcon />
            Reset
          </button>
        </div>

        {/* Country Picker */}
        <div className="form-group" ref={popoverRef}>
          <div className="field-head">
            <label className="field-label" htmlFor="country-picker-btn">
              Country
            </label>
          </div>
          <div className="country-picker-wrap">
            <button
              type="button"
              id="country-picker-btn"
              className="country-trigger"
              aria-expanded={countryOpen}
              onClick={() => {
                setCountryOpen((v) => !v);
                setCountryQuery('');
              }}
            >
              <span className="country-trigger-left">
                <FlagIcon code={country.code} name={country.name} />
                <span>{country.name}</span>
              </span>
              <ChevronsUpDownIcon />
            </button>

            {countryOpen && (
              <div className="country-popover" role="listbox" aria-label="Countries">
                <div className="country-search-box">
                  <input
                    type="text"
                    className="country-search-input"
                    placeholder={`Search ${COUNTRIES.length} countries...`}
                    value={countryQuery}
                    onChange={(e) => setCountryQuery(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="country-list">
                  {filteredCountries.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      className={`country-option ${c.code === country.code ? 'selected' : ''}`}
                      onClick={() => {
                        onSelectCountry(c.code);
                        setCountryOpen(false);
                      }}
                    >
                      <span className="country-option-left">
                        <FlagIcon code={c.code} name={c.name} />
                        <span>{c.name}</span>
                      </span>
                      <span className="country-option-region">{c.region}</span>
                    </button>
                  ))}
                  {filteredCountries.length === 0 && (
                    <div style={{ padding: '12px', fontSize: 13.5, color: 'var(--muted)' }}>
                      No matching countries.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Age + Sex */}
        <div className="form-group form-row-2">
          <div>
            <div className="field-head">
              <label className="field-label" htmlFor="input-age">
                Age
              </label>
            </div>
            <div className="field-box">
              <input
                id="input-age"
                className="field-input"
                type="text"
                inputMode="numeric"
                value={profile.age === 0 ? '' : String(profile.age)}
                onChange={(e) => {
                  const digits = e.target.value.replace(/[^\d]/g, '');
                  const n = digits ? Math.min(99, parseInt(digits, 10)) : 0;
                  onChange({ age: n });
                }}
                onBlur={() => {
                  if (profile.age < 18) onChange({ age: 18 });
                }}
              />
              <span className="field-suffix">years</span>
            </div>
          </div>

          <div>
            <div className="field-head">
              <label className="field-label" htmlFor="select-sex">
                Sex
              </label>
            </div>
            <select
              id="select-sex"
              className="field-select"
              value={profile.sex}
              onChange={(e) => onChange({ sex: e.target.value as Sex })}
            >
              <option value="m">Male</option>
              <option value="f">Female</option>
            </select>
          </div>
        </div>

        {/* Gross income */}
        <div className="form-group">
          <div className="field-head">
            <label className="field-label" htmlFor="input-income">
              Gross income
            </label>
            <div className="switch" role="group" aria-label="Income period">
              <button
                type="button"
                className={profile.incomePeriod === 'monthly' ? 'active' : ''}
                onClick={() => handleIncomePeriodSwitch('monthly')}
              >
                Monthly
              </button>
              <button
                type="button"
                className={profile.incomePeriod === 'yearly' ? 'active' : ''}
                onClick={() => handleIncomePeriodSwitch('yearly')}
              >
                Yearly
              </button>
            </div>
          </div>
          <div className="field-box">
            <input
              id="input-income"
              className="field-input"
              type="text"
              inputMode="decimal"
              value={formattedIncome}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.]/g, '');
                const num = raw === '' ? 0 : Math.min(1e9, parseFloat(raw));
                if (!Number.isNaN(num)) {
                  onChange({ incomeAmount: num });
                }
              }}
            />
            <select
              aria-label="Currency"
              className="inline-currency"
              value={
                currencyOptions.includes(profile.incomeCurrency)
                  ? profile.incomeCurrency
                  : 'USD'
              }
              onChange={(e) => handleCurrencySwitch(e.target.value)}
            >
              {currencyOptions.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
          {fxConversionHint && (
            <div className="fx-hint tabular">
              <span>{fxConversionHint}</span>
              <span>Price level: {Math.round(country.currency.priceLevel * 100)}% of US</span>
            </div>
          )}
        </div>

        {/* Height */}
        <div className="form-group">
          <div className="field-head">
            <label className="field-label" htmlFor="input-height-primary">
              Height
            </label>
            <div className="switch" role="group" aria-label="Height units">
              <button
                type="button"
                className={profile.heightUnit === 'ft' ? 'active' : ''}
                onClick={() => onChange({ heightUnit: 'ft' })}
              >
                ft / in
              </button>
              <button
                type="button"
                className={profile.heightUnit === 'cm' ? 'active' : ''}
                onClick={() => onChange({ heightUnit: 'cm' })}
              >
                cm
              </button>
            </div>
          </div>

          {profile.heightUnit === 'ft' ? (
            <div className="form-row-2">
              <div className="field-box">
                <input
                  id="input-height-primary"
                  aria-label="Feet"
                  className="field-input"
                  type="text"
                  inputMode="numeric"
                  value={String(ft)}
                  onChange={(e) => {
                    const f = Math.min(8, Math.max(3, parseInt(e.target.value.replace(/[^\d]/g, '') || '0', 10)));
                    const nextCm = (f * 12 + inches) * 2.54;
                    onChange({ heightCm: Math.min(240, Math.max(115, nextCm)) });
                  }}
                />
                <span className="field-suffix">ft</span>
              </div>
              <div className="field-box">
                <input
                  id="input-height-inches"
                  aria-label="Inches"
                  className="field-input"
                  type="text"
                  inputMode="decimal"
                  value={String(inches)}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9.]/g, '');
                    const inc = Math.min(11.9, Math.max(0, parseFloat(raw || '0')));
                    if (!Number.isNaN(inc)) {
                      const nextCm = (ft * 12 + inc) * 2.54;
                      onChange({ heightCm: Math.min(240, Math.max(115, nextCm)) });
                    }
                  }}
                />
                <span className="field-suffix">in</span>
              </div>
            </div>
          ) : (
            <div className="field-box">
              <input
                id="input-height-primary"
                className="field-input"
                type="text"
                inputMode="decimal"
                value={String(Math.round(profile.heightCm * 10) / 10)}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9.]/g, '');
                  const cm = parseFloat(raw || '0');
                  if (!Number.isNaN(cm)) {
                    onChange({ heightCm: Math.min(240, Math.max(110, cm)) });
                  }
                }}
              />
              <span className="field-suffix">cm</span>
            </div>
          )}
        </div>

        {/* Weight */}
        <div className="form-group">
          <div className="field-head">
            <label className="field-label" htmlFor="input-weight">
              Weight
            </label>
            <div className="switch" role="group" aria-label="Weight units">
              <button
                type="button"
                className={profile.weightUnit === 'kg' ? 'active' : ''}
                onClick={() => onChange({ weightUnit: 'kg' })}
              >
                kg
              </button>
              <button
                type="button"
                className={profile.weightUnit === 'lb' ? 'active' : ''}
                onClick={() => onChange({ weightUnit: 'lb' })}
              >
                lb
              </button>
            </div>
          </div>
          <div className="field-box">
            <input
              id="input-weight"
              className="field-input"
              type="text"
              inputMode="decimal"
              value={String(weightDisplay)}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.]/g, '');
                const val = parseFloat(raw || '0');
                if (!Number.isNaN(val) && val > 0) {
                  const kg = profile.weightUnit === 'lb' ? val / 2.2046226 : val;
                  onChange({ weightKg: Math.min(260, Math.max(30, kg)) });
                }
              }}
            />
            <span className="field-suffix">{profile.weightUnit}</span>
          </div>
        </div>

        {/* Relationship history */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <span className="field-label">Relationship history</span>

          <div className="rel-row">
            <span>Marriage</span>
            <div className="switch" role="group" aria-label="Marriage history">
              {relOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={profile.marriage === opt.value ? 'active' : ''}
                  onClick={() => onChange({ marriage: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rel-row">
            <span>Living together</span>
            <div className="switch" role="group" aria-label="Living together history">
              {relOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={profile.livingTogether === opt.value ? 'active' : ''}
                  onClick={() => onChange({ livingTogether: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sidebar-actions">
          <button
            type="button"
            className="btn-shuffle"
            id="btn-random-profile"
            onClick={onRandom}
          >
            <ShuffleIcon />
            Try a random profile
          </button>

          <button
            type="button"
            className="btn-simulate-1pct"
            id="btn-simulate-1pct"
            onClick={onSimulateOnePercent}
          >
            <SparkIcon />
            Simulate a real Top 1%er
          </button>
        </div>

        <div className="privacy-foot">
          <LockIcon />
          <span>Your answers stay on this device</span>
        </div>
      </aside>
    </div>
  );
};
