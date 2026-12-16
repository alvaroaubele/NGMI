# YNGMI — It’s So Over (The 1% Reality Check)

A satirical, statistically rigorous counterpart to *You Are Doing Okay*, built around a single brutal question: **are you actually in the Top 1% of your country, or is it completely over?**

## What It Does

- **The 1% Composite Verdict (`IT'S SO OVER` vs `WE'RE SO BACK`)**: Combines income, height, physique (BMI), and relationship status into a country-calibrated weighted composite score — automatically flipping from oxblood NGMI mode to emerald victory mode if you actually clear `Top 1.0%`.
- **Correlation-Adjusted Gaussian Copula Model**:
  - Naive independent multiplication (`1% salary × 1% height = 0.01%`) distorts reality because real-world human traits are correlated.
  - YNGMI maps each country-specific marginal distribution to standard normal scores $Z_i \sim \mathcal{N}(0, 1)$, applies an empirical **country-, sex-, and age-specific 4×4 correlation matrix** $\mathbf{R}$ (capturing the height-earnings premium, McLaren's development-dependent income–BMI gradient reversal, and marriage–earnings selection), and divides the weighted composite by the true correlated standard deviation $\sigma_{\text{corr}} = \sqrt{\mathbf{w}^\top \mathbf{R} \mathbf{w}}$.
  - Guarantees **exactly 1.0% of adults in each country** clear the Top 1% composite threshold.
  - Also computes exact multivariate upper-tail joint survival odds $P(\mathbf{Z} \ge \mathbf{z})$ via **Genz's (1992) Cholesky separation-of-variables QMC algorithm**, comparing naive independent odds vs. correlated copula odds side by side.
- **100+ Country Geo-Arbitrage Table**: Compare your exact build across 106 countries across all continents, filter by region or `Top 1% only`, and click any row to relocate.
- **Interactive Reverse Sliders & Escape Plan**: Drag the 10-bill income sliders to solve for required earnings, snap your income to the exact minimum needed to crack the 1% at your current height & BMI, or export a custom PNG Verdict Card.
- **100% Client-Side**: Zero servers, zero tracking, zero environment variables required.

## Vercel Deployment Settings

| Setting | Value |
| :--- | :--- |
| **Git Repository** | `alvaroaubele/NGMI` |
| **Production Branch** | `main` |
| **Framework Preset** | `Vite` |
| **Root Directory** | `./` (default) |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Install Command** | `npm install` |
| **Environment Variables** | None required |

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```
