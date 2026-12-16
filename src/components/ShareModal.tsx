import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  type ArchetypeResult,
  formatCompactPercent,
  formatHeight,
  formatMoney,
  formatTopOrBottom,
  type FullEvaluation,
  type InsideOnePercentEvaluation,
  type OptimizationLevers,
  usdMonthlyToDisplayAmount,
  type UserProfile,
} from '../math/statistics';
import { CheckIcon, CloseIcon, CopyIcon, DownloadIcon, XLogoIcon } from './Icons';
import type { GeoPassportSummary } from './ResultCards';

interface ShareModalProps {
  open: boolean;
  profile: UserProfile;
  evalData: FullEvaluation;
  insideEval: InsideOnePercentEvaluation;
  archetype: ArchetypeResult;
  levers: OptimizationLevers;
  geoSummary: GeoPassportSummary;
  insideMode: boolean;
  onClose: () => void;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  profile,
  evalData,
  insideEval,
  archetype,
  levers,
  geoSummary,
  insideMode,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [includeVerdict, setIncludeVerdict] = useState(true);
  const [includeIncome, setIncludeIncome] = useState(true);
  const [includeHeight, setIncludeHeight] = useState(true);
  const [includeWeight, setIncludeWeight] = useState(true);
  const [includeRel, setIncludeRel] = useState(false);
  const [includePassport, setIncludePassport] = useState(true);
  const [showAnswers, setShowAnswers] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const xCaption = useMemo(() => {
    const { country } = evalData;
    const currSym = profile.incomeCurrency === 'USD' ? '$' : country.currency.symbol;
    const url = typeof window !== 'undefined' ? window.location.origin : '';

    if (insideMode && evalData.isOnePercent) {
      const insideStr =
        insideEval.compositeInsideTopPct <= 50
          ? `Top ${formatCompactPercent(insideEval.compositeInsideTopPct)}`
          : `Bottom ${formatCompactPercent(100 - insideEval.compositeInsideTopPct)}`;
      return `YNGMI put me inside the ${country.name} 1% — and ranked me ${insideStr} of 1%ers ("${archetype.title}"). ${
        insideEval.isTopOneOfOne ? 'Top 0.01% cleared.' : 'Still over.'
      }${url ? `\n\nCheck your 1% verdict: ${url}` : ''}`;
    }

    const rankStr =
      evalData.compositeTopPct <= 50
        ? `Top ${formatCompactPercent(evalData.compositeTopPct)}`
        : `Bottom ${formatCompactPercent(100 - evalData.compositeTopPct)}`;

    const extra =
      !evalData.isOnePercent && levers.leanSavingsUsdMo !== null
        ? ` Getting to BMI ${levers.optimalBmi} would cut my 1% income target by ${formatMoney(
            usdMonthlyToDisplayAmount(levers.leanSavingsUsdMo, profile, country),
            currSym,
            profile.incomePeriod
          )}.`
        : geoSummary.top1Count > 0
        ? ` Top 1% in ${geoSummary.top1Count}/${geoSummary.totalCountries} countries.`
        : ` Top 1% in 0/${geoSummary.totalCountries} countries.`;

    return `YNGMI diagnosed me as "${archetype.title}" — ${rankStr} in ${country.name} (${
      evalData.isOnePercent ? "WE'RE SO BACK" : "IT'S OVER"
    }).${extra}${url ? `\n\nCheck yours: ${url}` : ''}`;
  }, [evalData, insideEval, archetype, levers, geoSummary, insideMode, profile]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const blocks: string[] = [];
    if (includeVerdict) blocks.push('verdict');
    if (includeIncome) blocks.push('income');
    if (includeHeight) blocks.push('height');
    if (includeWeight) blocks.push('weight');
    if (includeRel) blocks.push('rel');
    if (includePassport) blocks.push('passport');
    if (blocks.length === 0) blocks.push('verdict');

    const W = 720;
    const pad = 34;
    const cardW = W - pad * 2;
    const headerH = 66;
    const footerH = 64;
    const blockH: Record<string, number> = {
      verdict: 204,
      income: 152,
      height: 142,
      weight: 142,
      rel: 138,
      passport: 92,
    };
    const gap = 16;
    const totalBlocksH =
      blocks.reduce((sum, k) => sum + blockH[k], 0) + gap * (blocks.length - 1);
    const H = pad + headerH + totalBlocksH + footerH + 14;

    canvas.width = W;
    canvas.height = H;

    ctx.fillStyle = '#f6f5ec';
    ctx.fillRect(0, 0, W, H);

    const { country } = evalData;
    const sexWord = profile.sex === 'm' ? 'Men' : 'Women';
    const currSym = profile.incomeCurrency === 'USD' ? '$' : country.currency.symbol;

    ctx.fillStyle = '#172c23';
    ctx.font = '700 28px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      insideMode ? `${country.name} · Inside the 1%` : `${country.name}`,
      pad,
      pad + 34
    );

    if (showAnswers) {
      ctx.fillStyle = '#545e55';
      ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
      const summary = `${profile.age}yo · ${profile.sex === 'm' ? 'Male' : 'Female'} · ${formatMoney(
        profile.incomeAmount,
        currSym,
        profile.incomePeriod
      )} · ${formatHeight(profile.heightCm, profile.heightUnit)}`;
      ctx.fillText(summary, pad, pad + 58);
    }

    let y = pad + headerH;

    blocks.forEach((b) => {
      const h = blockH[b];
      if (b === 'verdict') {
        const bg = insideMode
          ? !evalData.isOnePercent
            ? '#211215'
            : insideEval.isTopOneOfOne
            ? '#102e24'
            : '#171411'
          : evalData.isOnePercent
          ? '#153d30'
          : '#211215';
        const acc = insideMode
          ? !evalData.isOnePercent
            ? '#ff8e72'
            : insideEval.isTopOneOfOne
            ? '#d4fb8c'
            : '#f5d37a'
          : evalData.isOnePercent
          ? '#d4fb8c'
          : '#ff8e72';

        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = bg;
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode ? 'Inside the 1% Verdict' : 'The 1% Verdict',
          pad + 24,
          y + 34
        );

        const badgeText = insideMode
          ? !evalData.isOnePercent
            ? 'EVICTED FROM 1%'
            : insideEval.isTopOneOfOne
            ? 'TOP 0.01% · ASCENDED'
            : 'INSIDE THE 1%'
          : evalData.isOnePercent
          ? 'TOP 1% · MADE IT'
          : 'IT’S SO OVER · NGMI';
        ctx.font = '700 14px "DM Sans", system-ui, sans-serif';
        const bw = ctx.measureText(badgeText).width + 24;
        roundRect(ctx, pad + cardW - bw - 22, y + 15, bw, 28, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fill();
        ctx.fillStyle = acc;
        ctx.fillText(badgeText, pad + cardW - bw - 10, y + 34);

        ctx.fillStyle = acc;
        ctx.font = '700 46px "DM Sans", system-ui, sans-serif';
        const natTop = insideMode
          ? insideEval.compositeInsideTopPct
          : evalData.compositeTopPct;
        const wldTop = insideMode
          ? insideEval.worldCompositeInsideTopPct
          : evalData.worldCompositeTopPct;

        const natStr =
          insideMode && !evalData.isOnePercent
            ? 'Outside 1%'
            : natTop <= 50
            ? `Top ${formatCompactPercent(natTop)}`
            : `Bottom ${formatCompactPercent(100 - natTop)}`;
        const wldStr =
          insideMode && !evalData.isWorldOnePercent
            ? 'Outside 1%'
            : wldTop <= 50
            ? `Top ${formatCompactPercent(wldTop)}`
            : `Bottom ${formatCompactPercent(100 - wldTop)}`;

        ctx.fillText(natStr, pad + 24, y + 96);
        ctx.fillText(wldStr, pad + cardW / 2 + 12, y + 96);

        ctx.fillStyle = '#e0d6d4';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode
            ? `Of Top 1% ${sexWord.toLowerCase()} nationwide`
            : `${sexWord} nationwide (copula)`,
          pad + 24,
          y + 124
        );
        ctx.fillText(
          insideMode ? 'Of Worldwide Top 1%' : 'Worldwide (copula)',
          pad + cardW / 2 + 12,
          y + 124
        );

        // Archetype diagnosis bar inside canvas verdict block
        roundRect(ctx, pad + 22, y + 142, cardW - 44, 44, 12);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.fillStyle = acc;
        ctx.font = '700 15px "DM Sans", system-ui, sans-serif';
        ctx.fillText(`ARCHETYPE · ${archetype.title}`, pad + 36, y + 169);
      }

      if (b === 'income') {
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = '#153d30';
        ctx.fill();

        ctx.fillStyle = '#fbfff6';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode
            ? 'Income · Inside 1%'
            : profile.incomePeerMode === 'age'
            ? `Income · Age ${evalData.incomeAgeBandLabel}`
            : 'Income',
          pad + 24,
          y + 34
        );

        const incNat = insideMode
          ? insideEval.incomeNatInsidePct
          : evalData.incomeNatPct;
        const incWld = insideMode
          ? insideEval.incomeWorldInsidePct
          : evalData.incomeWorldPct;

        ctx.fillStyle = '#d4fb8c';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(formatTopOrBottom(incNat).full, pad + 24, y + 88);
        ctx.fillText(formatTopOrBottom(incWld).full, pad + cardW / 2 + 12, y + 88);

        ctx.fillStyle = '#d0e1d7';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode ? 'Of Top 1%ers nationwide' : 'Adults nationwide',
          pad + 24,
          y + 118
        );
        ctx.fillText(
          `${insideMode ? 'World 1%' : 'World'} · ${
            profile.worldMode === 'ppp' ? 'Price-adjusted' : 'Nominal'
          }`,
          pad + cardW / 2 + 12,
          y + 118
        );
      }

      if (b === 'height') {
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = '#e7e2fc';
        ctx.fill();

        ctx.fillStyle = '#2e234e';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText(insideMode ? 'Height · Inside 1%' : 'Height', pad + 24, y + 34);

        const htNat = insideMode ? insideEval.heightNatInsidePct : evalData.heightNatPct;
        const htWld = insideMode
          ? insideEval.heightWorldInsidePct
          : evalData.heightWorldPct;

        ctx.fillStyle = '#503b9e';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(formatTopOrBottom(htNat).full, pad + 24, y + 86);
        ctx.fillText(formatTopOrBottom(htWld).full, pad + cardW / 2 + 12, y + 86);

        ctx.fillStyle = '#494063';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode ? `Of Top 1% ${sexWord.toLowerCase()}` : `${sexWord} nationwide`,
          pad + 24,
          y + 116
        );
        ctx.fillText(
          insideMode ? `World Top 1% ${sexWord.toLowerCase()}` : `${sexWord} worldwide`,
          pad + cardW / 2 + 12,
          y + 116
        );
      }

      if (b === 'weight') {
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = '#d3eff4';
        ctx.fill();

        ctx.fillStyle = '#103949';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode
            ? `Weight · BMI ${evalData.bmi.toFixed(1)} (Inside 1%)`
            : `Weight · BMI ${evalData.bmi.toFixed(1)}`,
          pad + 24,
          y + 34
        );

        const bmiCdfVal = insideMode ? insideEval.bmiNatInsideCdf : evalData.bmiNatCdf;
        const bmiNat =
          bmiCdfVal <= 0.5
            ? `Lowest ${formatCompactPercent(bmiCdfVal * 100)}`
            : `Highest ${formatCompactPercent((1 - bmiCdfVal) * 100)}`;
        const physTop = insideMode
          ? (1 - insideEval.physiqueNatInsidePct) * 100
          : evalData.physiqueNatTopPct;

        ctx.fillStyle = '#086584';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(bmiNat, pad + 24, y + 86);
        ctx.fillText(`Top ${formatCompactPercent(physTop)}`, pad + cardW / 2 + 12, y + 86);

        ctx.fillStyle = '#315561';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode ? 'Of Top 1% peers by BMI' : `${sexWord} nationwide by BMI`,
          pad + 24,
          y + 116
        );
        ctx.fillText(
          insideMode ? 'Physique inside 1%' : 'Physique score',
          pad + cardW / 2 + 12,
          y + 116
        );
      }

      if (b === 'rel') {
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = '#ffe7d1';
        ctx.fill();

        ctx.fillStyle = '#492915';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          insideMode ? 'Relationships · Inside 1%' : 'Relationships',
          pad + 24,
          y + 34
        );

        const relShare = insideMode
          ? insideEval.relInsideSameStatusShare
          : evalData.relationship.sameStatusShare;

        ctx.fillStyle = '#ad4b16';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(`${(relShare * 100).toFixed(1)}%`, pad + 24, y + 88);

        ctx.fillStyle = '#604430';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          `of ${insideMode ? 'Top 1% ' : ''}${sexWord.toLowerCase()} aged ${
            evalData.relationship.bracket.label
          } ${evalData.relationship.statusLabel}`,
          pad + 24,
          y + 118
        );
      }

      if (b === 'passport') {
        roundRect(ctx, pad, y, cardW, h, 20);
        ctx.fillStyle = '#fffefa';
        ctx.fill();
        ctx.strokeStyle = '#dfdfd4';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#545e55';
        ctx.font = '600 15px "DM Sans", system-ui, sans-serif';
        ctx.fillText('GEO-ARBITRAGE PASSPORT', pad + 24, y + 32);

        ctx.fillStyle = '#172c23';
        ctx.font = '700 22px "DM Sans", system-ui, sans-serif';
        const line =
          geoSummary.top1Count > 0
            ? `Top 1% in ${geoSummary.top1Count} of ${geoSummary.totalCountries} countries${
                geoSummary.richestTop1Name
                  ? ` · Richest: ${geoSummary.richestTop1Name}`
                  : ''
              }`
            : `Top 1% in 0 of ${geoSummary.totalCountries} countries · Closest: ${geoSummary.bestCountryName}`;
        ctx.fillText(line, pad + 24, y + 66);
      }

      y += h + gap;
    });

    const footY = H - 28;
    const isGold = insideMode && evalData.isOnePercent && !insideEval.isTopOneOfOne;
    const isGreen = insideMode ? insideEval.isTopOneOfOne : evalData.isOnePercent;
    ctx.fillStyle = isGreen ? '#153d30' : isGold ? '#171411' : '#211215';
    ctx.beginPath();
    ctx.arc(W / 2 - 102, footY - 7, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isGreen ? '#d4fb8c' : isGold ? '#f5d37a' : '#ff8e72';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 112, footY - 2);
    ctx.bezierCurveTo(
      W / 2 - 106,
      footY - 2,
      W / 2 - 106,
      footY - 14,
      W / 2 - 102,
      footY - 14
    );
    ctx.bezierCurveTo(
      W / 2 - 98,
      footY - 14,
      W / 2 - 98,
      footY - 2,
      W / 2 - 92,
      footY - 2
    );
    ctx.stroke();

    const footerBrand = insideMode
      ? insideEval.isTopOneOfOne
        ? 'YNGMI · Top 0.01%'
        : 'YNGMI · Inside the 1%'
      : evalData.isOnePercent
      ? 'YNGMI · We’re So Back'
      : 'YNGMI · It’s So Over';
    ctx.fillStyle = '#172c23';
    ctx.font = '700 21px "DM Sans", system-ui, sans-serif';
    ctx.fillText(footerBrand, W / 2 - 80, footY);
  }, [
    open,
    profile,
    evalData,
    insideEval,
    archetype,
    geoSummary,
    insideMode,
    includeVerdict,
    includeIncome,
    includeHeight,
    includeWeight,
    includeRel,
    includePassport,
    showAnswers,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = insideMode
      ? `yngmi-inside-1pct-${evalData.country.code.toLowerCase()}.png`
      : `yngmi-verdict-${evalData.country.code.toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(xCaption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in insecure contexts; fail silently
    }
  };

  const xIntentHref = `https://x.com/intent/tweet?text=${encodeURIComponent(xCaption)}`;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Share verdict"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card wide">
        <div className="modal-header">
          <h2>{insideMode ? 'Share Inside-1% verdict' : 'Share verdict'}</h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close share modal"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="share-grid">
          <div className="share-preview-box">
            <canvas ref={canvasRef} />
          </div>

          <div className="share-options">
            <h3>Include in image</h3>
            <label className="check-row">
              <input
                type="checkbox"
                checked={includeVerdict}
                onChange={(e) => setIncludeVerdict(e.target.checked)}
              />
              <span>{insideMode ? 'Inside the 1% Verdict' : 'The 1% Verdict'}</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={includeIncome}
                onChange={(e) => setIncludeIncome(e.target.checked)}
              />
              <span>Income</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={includeHeight}
                onChange={(e) => setIncludeHeight(e.target.checked)}
              />
              <span>Height</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={includeWeight}
                onChange={(e) => setIncludeWeight(e.target.checked)}
              />
              <span>Weight &amp; BMI</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={includeRel}
                onChange={(e) => setIncludeRel(e.target.checked)}
              />
              <span>Relationships</span>
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={includePassport}
                onChange={(e) => setIncludePassport(e.target.checked)}
              />
              <span>Geo-Arbitrage Passport</span>
            </label>

            <div className="share-divider" />

            <label className="check-row">
              <input
                type="checkbox"
                checked={showAnswers}
                onChange={(e) => setShowAnswers(e.target.checked)}
              />
              <span>
                Show my answers
                <span className="check-desc">
                  Adds your exact age, income, and height to the card header.
                </span>
              </span>
            </label>

            <button
              type="button"
              className="btn-primary"
              style={{ marginTop: 10, width: '100%' }}
              onClick={handleDownload}
              id="btn-save-png"
            >
              <DownloadIcon />
              Save PNG
            </button>

            <div className="share-social-row">
              <button
                type="button"
                className="btn-copy-caption"
                id="btn-copy-x-caption"
                onClick={handleCopyCaption}
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
                <span>{copied ? 'Copied!' : 'Copy X text'}</span>
              </button>

              <a
                href={xIntentHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-x-post"
                id="link-post-on-x"
              >
                <XLogoIcon />
                <span>Post on X</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
