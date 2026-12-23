// Measures today's volatility with the page's own code and saves it as the page's fallback.
// Run: npm run save:volatility
import { writeFileSync } from 'node:fs';
import { fetchVolatility } from '../src/lib/volatility.ts';

const saved = {};
for (const asset of ['BTC', 'NVDA', 'MU', 'SOXL']) {
  const { annualVol, asOfMs } = await fetchVolatility(asset, Date.now());
  saved[asset] = { annualVol: Number(annualVol.toFixed(4)), asOfMs };
  console.log(asset, saved[asset].annualVol, new Date(asOfMs).toISOString());
}
writeFileSync(
  new URL('../src/data/savedVolatility.json', import.meta.url),
  `${JSON.stringify(saved, null, 2)}\n`,
);
