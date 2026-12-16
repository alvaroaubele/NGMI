import { useMemo, useState } from 'react';
import { COUNTRIES, COUNTRY_BY_CODE } from './data/countries';
import {
  evaluateProfileForCountry,
  percentileToIncome,
  usdMonthlyToDisplayAmount,
  type UserProfile,
} from './math/statistics';
import { CountriesSection } from './components/CountriesSection';
import { BookIcon, BrandLogo, ShareIcon, ShieldIcon } from './components/Icons';
import { type GlobalModalKind, Modals } from './components/Modals';
import { ProfileSidebar } from './components/ProfileSidebar';
import { ResultCards } from './components/ResultCards';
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
  weightPreset: 'realistic',
};

export function App() {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [modal, setModal] = useState<GlobalModalKind>(null);

  const country = COUNTRY_BY_CODE[profile.countryCode] ?? COUNTRY_BY_CODE.US;

  const evalData = useMemo(
    () => evaluateProfileForCountry(profile, country),
    [profile, country]
  );

  const handleUpdate = (patch: Partial<UserProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  };

  const handleSelectCountry = (nextCode: string) => {
    const nextCountry = COUNTRY_BY_CODE[nextCode];
    if (!nextCountry) return;
    setProfile((prev) => {
      // Preserve current USD purchasing input cleanly when switching country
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
  };

  const handleRandomProfile = () => {
    const pick = COUNTRIES[Math.floor(Math.random() * COUNTRIES.length)];
    const sex = Math.random() < 0.5 ? 'm' : 'f';
    const age = Math.floor(22 + Math.random() * 34);
    const pInc = Math.min(0.996, Math.max(0.08, Math.pow(Math.random(), 0.72)));
    const usdMo = percentileToIncome(pInc, pick.incomeUsdMo, pick.paretoAlpha);
    const htMean = sex === 'm' ? pick.heightCm.m : pick.heightCm.f;
    const htSd = sex === 'm' ? 7.0 : 6.4;
    // Box-Muller normal sample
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
    // ~96th percentile height + optimal athletic BMI + ~98.5th percentile income + married
    const heightCm = Math.round((htMean + 1.75 * htSd) * 10) / 10;
    const optBmi = profile.sex === 'm' ? 22.5 : 21.1;
    const weightKg = Math.round(optBmi * Math.pow(heightCm / 100, 2) * 10) / 10;
    const usdMo = percentileToIncome(0.985, country.incomeUsdMo, country.paretoAlpha);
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

  const handleApplyMinTop1Income = () => {
    if (evalData.requiredIncomeForTop1UsdMo === null) return;
    // Add 1% safety nudge so rounding lands clearly inside <= 1.00%
    const targetUsdMo = evalData.requiredIncomeForTop1UsdMo * 1.02;
    const dispAmt = Math.ceil(usdMonthlyToDisplayAmount(targetUsdMo, profile, country));
    setProfile((prev) => ({ ...prev, incomeAmount: dispAmt }));
  };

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
          <BrandLogo victory={evalData.isOnePercent} />
          <h1>
            YNGMI ·{' '}
            <em className={evalData.isOnePercent ? 'back-em' : 'over-em'}>
              {evalData.isOnePercent ? 'We’re So Back' : 'It’s So Over'}
            </em>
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

          <button
            type="button"
            className={`btn-primary ${evalData.isOnePercent ? '' : 'ngmi-cta'}`}
            id="btn-share-verdict"
            onClick={() => setModal('share')}
          >
            <ShareIcon />
            <span>Share verdict</span>
          </button>
        </nav>
      </header>

      <main className="layout" id="top">
        <ProfileSidebar
          profile={profile}
          country={country}
          onChange={handleUpdate}
          onSelectCountry={handleSelectCountry}
          onReset={handleReset}
          onRandom={handleRandomProfile}
          onSimulateOnePercent={handleSimulateOnePercent}
        />

        <ResultCards
          profile={profile}
          evalData={evalData}
          onUpdateProfile={handleUpdate}
          onOpenModal={(kind) => setModal(kind)}
        />
      </main>

      <CountriesSection
        profile={profile}
        currentEval={evalData}
        onSelectCountry={handleSelectCountry}
        onApplyMinTop1Income={handleApplyMinTop1Income}
      />

      <Modals
        modal={modal}
        profile={profile}
        evalData={evalData}
        onClose={() => setModal(null)}
        onUpdateProfile={handleUpdate}
      />

      <ShareModal
        open={modal === 'share'}
        profile={profile}
        evalData={evalData}
        onClose={() => setModal(null)}
      />
    </div>
  );
}

export default App;
