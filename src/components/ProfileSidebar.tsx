import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES, type CountryData } from '../data/countries';
import {
  BENCHMARK_PRESETS,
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
  onApplyPreset: (presetProfile: Partial<UserProfile>) => void;
}

type DraftField = 'age' | 'income' | 'ft' | 'in' | 'cm' | 'weight';

function sanitizeInt(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

function sanitizeDecimal(raw: string): string {
  // Normalize comma to dot for international keyboards and keep at most one decimal point
  const normalized = raw.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const firstDot = normalized.indexOf('.');
  if (firstDot === -1) return normalized;
  return (
    normalized.slice(0, firstDot + 1) +
    normalized.slice(firstDot + 1).replace(/\./g, '')
  );
}

export const ProfileSidebar: React.FC<ProfileSidebarProps> = ({
  profile,
  country,
  onChange,
  onSelectCountry,
  onReset,
  onRandom,
  onSimulateOnePercent,
  onApplyPreset,
}) => {
  const [countryOpen, setCountryOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [focusedField, setFocusedField] = useState<DraftField | null>(null);
  const [draftValue, setDraftValue] = useState('');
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

  // Height & weight formatted display values (used when field is not actively focused)
  const { ft, inches } = cmToFtIn(profile.heightCm);
  const cmDisplay = Number((Math.round(profile.heightCm * 10) / 10).toFixed(1));
  const weightDisplay =
    profile.weightUnit === 'lb'
      ? Number((profile.weightKg * 2.2046226).toFixed(1))
      : Number(profile.weightKg.toFixed(1));

  const blurOnEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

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
                    maxLength={60}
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
                maxLength={2}
                value={focusedField === 'age' ? draftValue : String(profile.age)}
                onFocus={() => {
                  setFocusedField('age');
                  setDraftValue(String(profile.age));
                }}
                onChange={(e) => {
                  const clean = sanitizeInt(e.target.value);
                  setDraftValue(clean);
                  const n = parseInt(clean, 10);
                  if (!Number.isNaN(n) && n >= 18 && n <= 99) {
                    onChange({ age: n });
                  }
                }}
                onBlur={() => {
                  const n = parseInt(draftValue, 10);
                  if (!Number.isNaN(n)) {
                    onChange({ age: Math.min(99, Math.max(18, n)) });
                  }
                  setFocusedField(null);
                }}
                onKeyDown={blurOnEnter}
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
              maxLength={12}
              value={focusedField === 'income' ? draftValue : formattedIncome}
              onFocus={() => {
                setFocusedField('income');
                setDraftValue(
                  profile.incomeAmount > 0 ? String(Math.round(profile.incomeAmount)) : ''
                );
              }}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.]/g, '');
                setDraftValue(raw);
                if (raw === '') {
                  onChange({ incomeAmount: 0 });
                  return;
                }
                const num = parseFloat(raw);
                if (!Number.isNaN(num) && num >= 0 && num <= 1e9) {
                  onChange({ incomeAmount: num });
                }
              }}
              onBlur={() => {
                const num = parseFloat(draftValue);
                if (!Number.isNaN(num)) {
                  onChange({ incomeAmount: Math.min(1e9, Math.max(0, num)) });
                }
                setFocusedField(null);
              }}
              onKeyDown={blurOnEnter}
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
                onClick={() => {
                  setFocusedField(null);
                  onChange({ heightUnit: 'ft' });
                }}
              >
                ft / in
              </button>
              <button
                type="button"
                className={profile.heightUnit === 'cm' ? 'active' : ''}
                onClick={() => {
                  setFocusedField(null);
                  onChange({ heightUnit: 'cm' });
                }}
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
                  maxLength={1}
                  value={focusedField === 'ft' ? draftValue : String(ft)}
                  onFocus={() => {
                    setFocusedField('ft');
                    setDraftValue(String(ft));
                  }}
                  onChange={(e) => {
                    const clean = sanitizeInt(e.target.value);
                    setDraftValue(clean);
                    const f = parseInt(clean, 10);
                    if (!Number.isNaN(f) && f >= 3 && f <= 8) {
                      const nextCm = (f * 12 + inches) * 2.54;
                      onChange({ heightCm: Math.min(240, Math.max(110, nextCm)) });
                    }
                  }}
                  onBlur={() => {
                    const f = parseInt(draftValue, 10);
                    if (!Number.isNaN(f)) {
                      const clampedF = Math.min(8, Math.max(3, f));
                      const nextCm = (clampedF * 12 + inches) * 2.54;
                      onChange({ heightCm: Math.min(240, Math.max(110, nextCm)) });
                    }
                    setFocusedField(null);
                  }}
                  onKeyDown={blurOnEnter}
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
                  maxLength={4}
                  value={focusedField === 'in' ? draftValue : String(inches)}
                  onFocus={() => {
                    setFocusedField('in');
                    setDraftValue(String(inches));
                  }}
                  onChange={(e) => {
                    const clean = sanitizeDecimal(e.target.value);
                    setDraftValue(clean);
                    const inc = parseFloat(clean);
                    if (!Number.isNaN(inc) && inc >= 0 && inc < 12) {
                      const nextCm = (ft * 12 + inc) * 2.54;
                      onChange({ heightCm: Math.min(240, Math.max(110, nextCm)) });
                    }
                  }}
                  onBlur={() => {
                    const inc = parseFloat(draftValue);
                    if (!Number.isNaN(inc)) {
                      const clampedIn = Math.min(11.9, Math.max(0, inc));
                      const nextCm = (ft * 12 + clampedIn) * 2.54;
                      onChange({ heightCm: Math.min(240, Math.max(110, nextCm)) });
                    }
                    setFocusedField(null);
                  }}
                  onKeyDown={blurOnEnter}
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
                maxLength={5}
                value={focusedField === 'cm' ? draftValue : String(cmDisplay)}
                onFocus={() => {
                  setFocusedField('cm');
                  setDraftValue(String(cmDisplay));
                }}
                onChange={(e) => {
                  const clean = sanitizeDecimal(e.target.value);
                  setDraftValue(clean);
                  const cm = parseFloat(clean);
                  if (!Number.isNaN(cm) && cm >= 110 && cm <= 240) {
                    onChange({ heightCm: cm });
                  }
                }}
                onBlur={() => {
                  const cm = parseFloat(draftValue);
                  if (!Number.isNaN(cm) && cm > 0) {
                    onChange({ heightCm: Math.min(240, Math.max(110, cm)) });
                  }
                  setFocusedField(null);
                }}
                onKeyDown={blurOnEnter}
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
                onClick={() => {
                  setFocusedField(null);
                  onChange({ weightUnit: 'kg' });
                }}
              >
                kg
              </button>
              <button
                type="button"
                className={profile.weightUnit === 'lb' ? 'active' : ''}
                onClick={() => {
                  setFocusedField(null);
                  onChange({ weightUnit: 'lb' });
                }}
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
              maxLength={6}
              value={focusedField === 'weight' ? draftValue : String(weightDisplay)}
              onFocus={() => {
                setFocusedField('weight');
                setDraftValue(String(weightDisplay));
              }}
              onChange={(e) => {
                const clean = sanitizeDecimal(e.target.value);
                setDraftValue(clean);
                const val = parseFloat(clean);
                if (!Number.isNaN(val) && val > 0) {
                  const kg = profile.weightUnit === 'lb' ? val / 2.2046226 : val;
                  if (kg >= 30 && kg <= 260) {
                    onChange({ weightKg: kg });
                  }
                }
              }}
              onBlur={() => {
                const val = parseFloat(draftValue);
                if (!Number.isNaN(val) && val > 0) {
                  const kg = profile.weightUnit === 'lb' ? val / 2.2046226 : val;
                  onChange({ weightKg: Math.min(260, Math.max(30, kg)) });
                }
                setFocusedField(null);
              }}
              onKeyDown={blurOnEnter}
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

          <select
            aria-label="Load a benchmark preset"
            id="select-benchmark-preset"
            className="preset-picker"
            value=""
            onChange={(e) => {
              const found = BENCHMARK_PRESETS.find((p) => p.id === e.target.value);
              if (found) {
                setFocusedField(null);
                onApplyPreset(found.profile);
              }
            }}
          >
            <option value="" disabled>
              Load a benchmark profile...
            </option>
            {BENCHMARK_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="privacy-foot">
          <LockIcon />
          <span>Your answers stay on this device</span>
        </div>
      </aside>
    </div>
  );
};
