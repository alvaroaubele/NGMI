import React, { useEffect, useRef, useState } from 'react';
import {
  formatCompactPercent,
  formatHeight,
  formatMoney,
  formatTopOrBottom,
  type FullEvaluation,
  type UserProfile,
} from '../math/statistics';
import { CloseIcon, DownloadIcon } from './Icons';

interface ShareModalProps {
  open: boolean;
  profile: UserProfile;
  evalData: FullEvaluation;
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
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [includeVerdict, setIncludeVerdict] = useState(true);
  const [includeIncome, setIncludeIncome] = useState(true);
  const [includeHeight, setIncludeHeight] = useState(true);
  const [includeWeight, setIncludeWeight] = useState(true);
  const [includeRel, setIncludeRel] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
    if (blocks.length === 0) blocks.push('verdict');

    const W = 720;
    const pad = 34;
    const cardW = W - pad * 2;
    const headerH = 66;
    const footerH = 64;
    const blockH: Record<string, number> = {
      verdict: 176,
      income: 152,
      height: 142,
      weight: 142,
      rel: 138,
    };
    const gap = 16;
    const totalBlocksH =
      blocks.reduce((sum, k) => sum + blockH[k], 0) + gap * (blocks.length - 1);
    const H = pad + headerH + totalBlocksH + footerH + 14;

    canvas.width = W;
    canvas.height = H;

    // Warm cream background matching youaredoingokay.com
    ctx.fillStyle = '#f6f5ec';
    ctx.fillRect(0, 0, W, H);

    const { country } = evalData;
    const sexWord = profile.sex === 'm' ? 'Men' : 'Women';
    const currSym = profile.incomeCurrency === 'USD' ? '$' : country.currency.symbol;

    // Top country header
    ctx.fillStyle = '#172c23';
    ctx.font = '700 28px "DM Sans", system-ui, sans-serif';
    ctx.fillText(`${country.name}`, pad, pad + 34);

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
        const bg = evalData.isOnePercent ? '#153d30' : '#211215';
        const acc = evalData.isOnePercent ? '#d4fb8c' : '#ff8e72';
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = bg;
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText('The 1% Verdict', pad + 24, y + 34);

        // Badge pill
        const badgeText = evalData.isOnePercent ? 'TOP 1% · MADE IT' : 'IT’S SO OVER · NGMI';
        ctx.font = '700 14px "DM Sans", system-ui, sans-serif';
        const bw = ctx.measureText(badgeText).width + 24;
        roundRect(ctx, pad + cardW - bw - 22, y + 15, bw, 28, 14);
        ctx.fillStyle = evalData.isOnePercent
          ? 'rgba(212,251,140,0.2)'
          : 'rgba(255,142,114,0.22)';
        ctx.fill();
        ctx.fillStyle = acc;
        ctx.fillText(badgeText, pad + cardW - bw - 10, y + 34);

        // Metrics
        ctx.fillStyle = acc;
        ctx.font = '700 48px "DM Sans", system-ui, sans-serif';
        const natStr =
          evalData.compositeTopPct <= 50
            ? `Top ${formatCompactPercent(evalData.compositeTopPct)}`
            : `Bottom ${formatCompactPercent(100 - evalData.compositeTopPct)}`;
        const wldStr =
          evalData.worldCompositeTopPct <= 50
            ? `Top ${formatCompactPercent(evalData.worldCompositeTopPct)}`
            : `Bottom ${formatCompactPercent(100 - evalData.worldCompositeTopPct)}`;
        ctx.fillText(natStr, pad + 24, y + 96);
        ctx.fillText(wldStr, pad + cardW / 2 + 12, y + 96);

        ctx.fillStyle = '#e0d6d4';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(`${sexWord} nationwide (copula)`, pad + 24, y + 126);
        ctx.fillText('Worldwide (copula)', pad + cardW / 2 + 12, y + 126);

        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
        ctx.fillText(evalData.verdict.subline, pad + 24, y + 156);
      }

      if (b === 'income') {
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = '#153d30';
        ctx.fill();

        ctx.fillStyle = '#fbfff6';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText('Income', pad + 24, y + 34);

        ctx.fillStyle = '#d4fb8c';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(formatTopOrBottom(evalData.incomeNatPct).full, pad + 24, y + 88);
        ctx.fillText(
          formatTopOrBottom(evalData.incomeWorldPct).full,
          pad + cardW / 2 + 12,
          y + 88
        );

        ctx.fillStyle = '#d0e1d7';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText('Adults nationwide', pad + 24, y + 118);
        ctx.fillText(
          `World · ${profile.worldMode === 'ppp' ? 'Price-adjusted' : 'Nominal'}`,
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
        ctx.fillText('Height', pad + 24, y + 34);

        ctx.fillStyle = '#503b9e';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(formatTopOrBottom(evalData.heightNatPct).full, pad + 24, y + 86);
        ctx.fillText(
          formatTopOrBottom(evalData.heightWorldPct).full,
          pad + cardW / 2 + 12,
          y + 86
        );

        ctx.fillStyle = '#494063';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(`${sexWord} nationwide`, pad + 24, y + 116);
        ctx.fillText(`${sexWord} worldwide`, pad + cardW / 2 + 12, y + 116);
      }

      if (b === 'weight') {
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = '#d3eff4';
        ctx.fill();

        ctx.fillStyle = '#103949';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText(`Weight · BMI ${evalData.bmi.toFixed(1)}`, pad + 24, y + 34);

        const bmiNat =
          evalData.bmiNatCdf <= 0.5
            ? `Lowest ${formatCompactPercent(evalData.bmiNatCdf * 100)}`
            : `Highest ${formatCompactPercent((1 - evalData.bmiNatCdf) * 100)}`;

        ctx.fillStyle = '#086584';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(bmiNat, pad + 24, y + 86);
        ctx.fillText(
          `Top ${formatCompactPercent(evalData.physiqueNatTopPct)}`,
          pad + cardW / 2 + 12,
          y + 86
        );

        ctx.fillStyle = '#315561';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(`${sexWord} nationwide by BMI`, pad + 24, y + 116);
        ctx.fillText('Physique score', pad + cardW / 2 + 12, y + 116);
      }

      if (b === 'rel') {
        roundRect(ctx, pad, y, cardW, h, 22);
        ctx.fillStyle = '#ffe7d1';
        ctx.fill();

        ctx.fillStyle = '#492915';
        ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText('Relationships', pad + 24, y + 34);

        ctx.fillStyle = '#ad4b16';
        ctx.font = '700 44px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          `${(evalData.relationship.sameStatusShare * 100).toFixed(1)}%`,
          pad + 24,
          y + 88
        );

        ctx.fillStyle = '#604430';
        ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
        ctx.fillText(
          `of ${sexWord.toLowerCase()} aged ${evalData.relationship.bracket.label} ${evalData.relationship.statusLabel}`,
          pad + 24,
          y + 118
        );
      }

      y += h + gap;
    });

    // Footer watermark matching youaredoingokay.com share card
    const footY = H - 28;
    ctx.fillStyle = evalData.isOnePercent ? '#153d30' : '#211215';
    ctx.beginPath();
    ctx.arc(W / 2 - 96, footY - 7, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = evalData.isOnePercent ? '#d4fb8c' : '#ff8e72';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 106, footY - 2);
    ctx.bezierCurveTo(
      W / 2 - 100,
      footY - 2,
      W / 2 - 100,
      footY - 14,
      W / 2 - 96,
      footY - 14
    );
    ctx.bezierCurveTo(
      W / 2 - 92,
      footY - 14,
      W / 2 - 92,
      footY - 2,
      W / 2 - 86,
      footY - 2
    );
    ctx.stroke();

    const footerBrand = evalData.isOnePercent
      ? 'YNGMI · We’re So Back'
      : 'YNGMI · It’s So Over';
    ctx.fillStyle = '#172c23';
    ctx.font = '700 21px "DM Sans", system-ui, sans-serif';
    ctx.fillText(footerBrand, W / 2 - 76, footY);
  }, [
    open,
    profile,
    evalData,
    includeVerdict,
    includeIncome,
    includeHeight,
    includeWeight,
    includeRel,
    showAnswers,
  ]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `yngmi-verdict-${evalData.country.code.toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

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
          <h2>Share verdict</h2>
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
              <span>The 1% Verdict</span>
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
              style={{ marginTop: 14, width: '100%' }}
              onClick={handleDownload}
              id="btn-save-png"
            >
              <DownloadIcon />
              Save PNG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
