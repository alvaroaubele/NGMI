import { useEffect, useMemo, useState } from 'react';
import { COUNTRIES, COUNTRY_BY_CODE } from './data/countries';
import {
  computeOptimizationLevers,
  evaluateInsideOnePercent,
  evaluateProfileForCountry,
  getArchetype,
  percentileToIncome,
  usdMonthlyToDisplayAmount,
  type UserProfile,
} from './math/statistics';
import { CountriesSection } from './components/CountriesSection';
import {
  BookIcon,
  BrandLogo,
  ChevronRightIcon,
  LockIcon,
  ShareIcon,
  ShieldIcon,
} from './components/Icons';
import { type GlobalModalKind, Modals } from './components/Modals';
import { ProfileSidebar } from './components/ProfileSidebar';
import { type GeoPassportSummary, ResultCards } from './components/ResultCards';
import { ShareModal } from './components/ShareModal';

const DEFAULT_PROFILE: UserProfile = {
  countryCode: 'US',
  age: 30,
  sex: 'm',
  incomeAmount: 1000,
  incomePeriod: 'monthly',
  incomeCurrency: 'USD',
  heightCm: 177.8, // 5 ft 10 in
  heightUnit: 'ft',
  weightKg: 75, // 165.3 lb
  weightUnit: 'lb',
  marriage: 'never',
  livingTogether: 'never',
  worldMode: 'ppp',
  incomePeerMode: 'all',
  weightPreset: 'realistic',
};

export function App() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [modal, setModal] = useState<GlobalModalKind>(null);
  const [insideMode, setInsideMode] = useState<boolean>(false);

  const country = COUNTRY_BY_CODE[profile.countryCode] ?? COUNTRY_BY_CODE.US;

  const evalData = useMemo(
    () => evaluateProfileForCountry(profile, country),
    [profile, country]
  );

  const insideEval = useMemo(
    () => evaluateInsideOnePercent(profile, evalData),
    [profile, evalData]
  );

  // Single 106-country evaluation shared across Geo-Arbitrage Passport, Share PNG, and Country Table
  const allCountryRows = useMemo(() => {
    const usdMo = evalData.incomeUsdMonthly;
    return COUNTRIES.map((c) => evaluateProfileForCountry(profile, c, usdMo));
  }, [profile, evalData.incomeUsdMonthly]);

  const geoSummary = useMemo<GeoPassportSummary>(() => {
    const top1 = allCountryRows.filter((r) => r.isOnePercent);
    const top001 = allCountryRows.filter((r) => r.compositeTopPct <= 0.01);
    const richestTop1 =
      top1.length > 0
        ? [...top1].sort((a, b) => b.country.incomeUsdMo[2] - a.country.incomeUsdMo[2])[0]
        : null;
    const best = [...allCountryRows].sort(
      (a, b) => a.compositeTopPct - b.compositeTopPct
    )[0];

    return {
      totalCountries: COUNTRIES.length,
      top1Count: top1.length,
      top001Count: top001.length,
      richestTop1Name: richestTop1 ? richestTop1.country.name : null,
      bestCountryName: best.country.name,
      bestCountryCode: best.country.code,
      bestCountryTopPct: best.compositeTopPct,
    };
  }, [allCountryRows]);

  const archetype = useMemo(
    () => getArchetype(evalData, insideEval, insideMode),
    [evalData, insideEval, insideMode]
  );

  const levers = useMemo(
    () => computeOptimizationLevers(profile, evalData),
    [profile, evalData]
  );

  // Sync URL hash (#inside-1pct) when user uses browser Back/Forward
  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash === '#inside-1pct') {
        if (evalData.isOnePercent) {
          setInsideMode(true);
        } else {
          window.history.replaceState(null, '', '#all');
          setInsideMode(false);
        }
      } else {
        setInsideMode(false);
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [evalData.isOnePercent]);

  const handleEnterInsideMode = () => {
    if (!evalData.isOnePercent) return;
    setInsideMode(true);
    if (window.location.hash !== '#inside-1pct') {
      window.history.pushState(null, '', '#inside-1pct');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitInsideMode = () => {
    setInsideMode(false);
    if (window.location.hash === '#inside-1pct') {
      window.history.pushState(null, '', '#all');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdate = (patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectCountry = (nextCode: string) => {
    const nextCountry = COUNTRY_BY_CODE[nextCode];
    if (!nextCountry) return;
    setProfile((prev) => {
      const currCountry = COUNTRY_BY_CODE[prev.countryCode] ?? COUNTRY_BY_CODE.US;
      const currentUsdMonthly =
        prev.incomeCurrency === 'USD'
          ? prev.incomePeriod === 'yearly'
            ? prev.incomeAmount / 12
            : prev.incomeAmount
          : (prev.incomePeriod === 'yearly' ? prev.incomeAmount / 12 : prev.incomeAmount) /
            currCountry.currency.fxPerUsd;

      const nextIncomeAmount =
        prev.incomePeriod === 'yearly'
          ? Math.round(currentUsdMonthly * 12)
          : Math.round(currentUsdMonthly);

      return {
        ...prev,
        countryCode: nextCountry.code,
        incomeCurrency: 'USD',
        incomeAmount: nextIncomeAmount,
        heightUnit: nextCountry.defaultHeightUnit,
        weightUnit: nextCountry.defaultWeightUnit,
      };
    });
  };

  const handleReset = () => {
    setProfile(DEFAULT_PROFILE);
    setInsideMode(false);
    if (window.location.hash === '#inside-1pct') {
      window.history.replaceState(null, '', '#all');
    }
  };

  const handleRandomProfile = () => {
    const pick = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
    const sex = Math.random() < 0.5 ? 'm' : 'f';
    const age = Math.floor(22 + Math.random() * 34);
    const pInc = Math.min(0.996, Math.max(0.08, Math.pow(Math.random(), 0.72)));
    const usdMo = percentileToIncome(pInc, pick.incomeUsdMo, pick.paretoAlpha);
    const htMean = sex === 'm' ? pick.heightCm.m : pick.heightCm.f;
    const htSd = sex === 'm' ? 7.0 : 6.4;
    const u1 = Math.max(1e-6, Math.random());
    const u2 = Math.random();
    const zHt = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const heightCm = Math.round((htMean + zHt * htSd) * 10) / 10;

    const bmiMean = sex === 'm' ? pick.bmiMean.m : pick.bmiMean.f;
    const zBmi = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2);
    const bmi = Math.min(40, Math.max(17.5, bmiMean + zBmi * 4.0));
    const weightKg = Math.round(bmi * Math.pow(heightCm / 100, 2) * 10) / 10;

    const marriageOpts = ['never', 'before', 'now'] as const;
    const marriage = marriageOpts[Math.floor(Math.random() * marriageOpts.length)];
    const livingTogether =
      marriage === 'now'
        ? 'now'
        : marriageOpts[Math.floor(Math.random() * marriageOpts.length)];

    setProfile((prev) => ({
      ...prev,
      countryCode: pick.code,
      age,
      sex,
      incomeCurrency: 'USD',
      incomePeriod: 'monthly',
      incomeAmount: Math.max(50, Math.round(usdMo)),
      heightCm,
      heightUnit: pick.defaultHeightUnit,
      weightKg,
      weightUnit: pick.defaultWeightUnit,
      marriage,
      livingTogether,
    }));
  };

  /** Populates a realistic Top 1% profile for the user's current country */
  const handleSimulateOnePercent = () => {
    const htMean = profile.sex === 'm' ? country.heightCm.m : country.heightCm.f;
    const htSd = profile.sex === 'm' ? 7.0 : 6.4;
    const heightCm = Math.round((htMean + 1.75 * htSd) * 10) / 10;
    const optBmi = profile.sex === 'm' ? 22.5 : 21.1;
    const weightKg = Math.round(optBmi * Math.pow(heightCm / 100, 2) * 10) / 10;
    const usdMo = percentileToIncome(0.985, evalData.activeIncomeKnotsUsdMo, country.paretoAlpha);
    const dispAmt = Math.round(usdMonthlyToDisplayAmount(usdMo, profile, country));

    setProfile((prev) => ({
      ...prev,
      age: Math.max(28, prev.age),
      incomeAmount: dispAmt,
      heightCm,
      weightKg,
      marriage: 'now',
      livingTogether: 'now',
    }));
  };

  const handleApplyPreset = (presetProfile: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...presetProfile }));
  };

  const handleApplyMinTop1Income = () => {
    if (evalData.requiredIncomeForTop1UsdMo === null) return;
    const targetUsdMo = evalData.requiredIncomeForTop1UsdMo * 1.02;
    const dispAmt = Math.ceil(usdMonthlyToDisplayAmount(targetUsdMo, profile, country));
    setProfile((prev) => ({ ...prev, incomeAmount: dispAmt }));
  };

  const handleApplyMinTop001Income = () => {
    if (insideEval.requiredIncomeForTop001UsdMo === null) return;
    const targetUsdMo = insideEval.requiredIncomeForTop001UsdMo * 1.03;
    const dispAmt = Math.ceil(usdMonthlyToDisplayAmount(targetUsdMo, profile, country));
    setProfile((prev) => ({ ...prev, incomeAmount: dispAmt }));
  };

  const logoVictory = insideMode ? insideEval.isTopOneOfOne : evalData.isOnePercent;

  return (
    <div className="page-shell">
      <header className="topbar">
        <a
          href="#top"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <BrandLogo victory={logoVictory} />
          <h1>
            YNGMI ·{' '}
            {insideMode ? (
              !evalData.isOnePercent ? (
                <em className="over-em">Evicted</em>
              ) : insideEval.isTopOneOfOne ? (
                <em className="back-em">Top 0.01%</em>
              ) : (
                <em className="inside-em">Inside the 1%</em>
              )
            ) : (
              <em className={evalData.isOnePercent ? 'back-em' : 'over-em'}>
                {evalData.isOnePercent ? 'We’re So Back' : 'It’s So Over'}
              </em>
            )}
          </h1>
        </a>

        <nav className="topbar-tools" aria-label="Site tools">
          <button
            type="button"
            className="tool-link"
            onClick={() => setModal('privacy')}
          >
            <ShieldIcon />
            <span>Your data is safe</span>
          </button>

          <button
            type="button"
            className="tool-link"
            onClick={() => setModal('sources')}
          >
            <BookIcon />
            <span>Math &amp; sources</span>
          </button>

          {!insideMode && !evalData.isOnePercent && (
            <button
              type="button"
              id="btn-topbar-locked-1pct"
              className="topbar-inside-link locked"
              title="Reach Top 1% in your country to unlock the Inside-1% view"
              onClick={() => {
                document
                  .getElementById('inside-1pct-locked-strip')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
            >
              <LockIcon size={13} />
              <span>Inside 1%</span>
            </button>
          )}

          {!insideMode && evalData.isOnePercent && (
            <a
              href="#inside-1pct"
              id="link-topbar-inside-1pct"
              className="topbar-inside-link"
              onClick={(e) => {
                e.preventDefault();
                handleEnterInsideMode();
              }}
            >
              <span>Inside the 1%</span>
              <ChevronRightIcon size={14} />
            </a>
          )}

          {insideMode && (
            <a
              href="#all"
              id="link-topbar-exit-inside-1pct"
              className="topbar-inside-link exit"
              onClick={(e) => {
                e.preventDefault();
                handleExitInsideMode();
              }}
            >
              <span>← All adults</span>
            </a>
          )}

          <button
            type="button"
            className={`btn-primary ${logoVictory ? '' : 'ngmi-cta'}`}
            id="btn-share-verdict"
            onClick={() => setModal('share')}
          >
            <ShareIcon />
            <span>Share verdict</span>
          </button>
        </nav>
      </header>

      {insideMode && (
        <div
          className={`inside-mode-bar ${evalData.isOnePercent ? '' : 'evicted'}`}
          role="status"
          id="inside-mode-ribbon"
        >
          <div className="inside-mode-left">
            <span className="inside-mode-tag">
              {evalData.isOnePercent ? 'Inside the 1% View' : 'Below 1% Threshold'}
            </span>
            <span>
              {evalData.isOnePercent
                ? `Every card below is conditioned on peers inside the Top 1% of ${country.name} — chasing the Top 1% of the 1% (0.01%).`
                : `Your stats fell below the Top 1% of ${country.name}. Raise your build or return to the general population view.`}
            </span>
          </div>
          <a
            href="#all"
            className="inside-mode-exit"
            onClick={(e) => {
              e.preventDefault();
              handleExitInsideMode();
            }}
          >
            ← Back to all adults
          </a>
        </div>
      )}

      <main className="layout" id="top">
        <ProfileSidebar
          profile={profile}
          country={country}
          onChange={handleUpdate}
          onSelectCountry={handleSelectCountry}
          onReset={handleReset}
          onRandom={handleRandomProfile}
          onSimulateOnePercent={handleSimulateOnePercent}
          onApplyPreset={handleApplyPreset}
        />

        <ResultCards
          profile={profile}
          evalData={evalData}
          insideEval={insideEval}
          archetype={archetype}
          levers={levers}
          geoSummary={geoSummary}
          insideMode={insideMode}
          onUpdateProfile={handleUpdate}
          onOpenModal={(kind) => setModal(kind)}
          onEnterInsideMode={handleEnterInsideMode}
          onExitInsideMode={handleExitInsideMode}
          onSimulateOnePercent={handleSimulateOnePercent}
        />
      </main>

      <CountriesSection
        profile={profile}
        allRows={allCountryRows}
        currentEval={evalData}
        currentInsideEval={insideEval}
        insideMode={insideMode}
        onSelectCountry={handleSelectCountry}
        onApplyMinTop1Income={handleApplyMinTop1Income}
        onApplyMinTop001Income={handleApplyMinTop001Income}
        onEnterInsideMode={handleEnterInsideMode}
      />

      <Modals
        modal={modal}
        profile={profile}
        evalData={evalData}
        insideEval={insideEval}
        insideMode={insideMode}
        onClose={() => setModal(null)}
        onUpdateProfile={handleUpdate}
      />

      <ShareModal
        open={modal === 'share'}
        profile={profile}
        evalData={evalData}
        insideEval={insideEval}
        archetype={archetype}
        levers={levers}
        geoSummary={geoSummary}
        insideMode={insideMode}
        onClose={() => setModal(null)}
      />
    </div>
  );
}

export default App;
