// SwingCatcher — a long-only dip buyer for the make.fun BTC race 24h.
// Trades Coinbase Wrapped BTC (CBBTC) on 1-minute Orca Whirlpool bars with
// $1,000 paper money.
//
// Idea, in one line: buy the dip below the 1-hour high, then hold to the
// end. The dev window drifts up with shallow dips, so the winning shape is
// a single well-timed entry, not grinding: every extra round trip pays
// ~$3 in fee, slippage and impact, and a take profit only locks in a gain
// while missing the rest of the drift.
//
//   - Entry: the close falls at least 50 bps (0.5%) below the highest close
//     of the last 60 bars (one hour). Buy all-in with the whole cash balance.
//   - Hold to the end: no take profit, no stop loss. The replay flattens
//     the position at the last close. The 25% max-drawdown guardrail is
//     far above anything this window shows (under 2%).
//   - Late fallback: if no dip has happened by bar 1200, buy all-in and
//     hold. The race guardrail needs at least 1 trade; the fallback only
//     fires on a window so smooth it never dipped 50 bps in 20 hours.
//   - Long only, one open position, at most one order per bar, max slippage
//     100 bps.
//
// Why this shape (measured on the frozen 24h dev window, 1,440 bars,
// 30 Nov 18:00 UTC - 1 Dec 18:00 UTC):
//   - The dev window drifts up 2.87% with a 1.94% max drawdown.
//     Buy-and-hold makes about +$25. A 150 bps dip entry (the old
//     DipCatcher) never triggers on this window at all — the dips are
//     shallower — so the threshold had to come down.
//   - A dip buyer that takes profit at +2% makes about +$27 on the real
//     harness: the take profit exits early and each re-entry pays the
//     ~$3 round-trip cost. A tight 40 bps / 1% grinder is far worse
//     (about +$4 on the real harness, 21 trades): the round-trip cost
//     eats every small edge. Holding the dip entry to the end keeps the
//     full drift for a single round-trip cost.
//   - This bot is built to catch the dip and ride the drift, not to grind.
//     That is the right shape for a tournament where only the top 50 of
//     ~3,500 entries are paid: upside on a favourable window matters,
//     downside does not (except the 25% max-drawdown guardrail, which
//     this bot stays far under).
//
// All arithmetic is integer (BigInt) on the harness's raw units, so the same
// bars always give the same orders, run after run. No clock, no environment,
// no Math.random. Diagnostics go to console.error only; stdout carries replies.

import { runBars, type BarsState, type BuyInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Lookback for the dip reference high: 60 one-minute bars = one hour. */
const LOOKBACK_BARS = 60;
/** Entry: close at least this many bps below the 60-bar high. */
const DIP_BPS = 50;
/** Scored window length in bars (24h of 1-minute bars). */
const WINDOW_BARS = 1440;
/** Do not open a new position in the last this many bars of the window. */
const NO_ENTRY_LAST_BARS = 30;
/** Late fallback: buy all-in if no trade yet by this bar. */
const FALLBACK_BAR = 1200;
/** Max slippage per order, in bps from the latest close. */
const MAX_SLIPPAGE_BPS = 100;

/** The closes seen so far, in raw price units (price_scale 5). */
const closes: bigint[] = [];
/** Whether any trade has happened yet in this window. */
let traded = false;

function highestClose(): bigint {
  let hi = 0n;
  const start = closes.length > LOOKBACK_BARS ? closes.length - LOOKBACK_BARS : 0;
  for (let i = start; i < closes.length; i++) {
    if (closes[i]! > hi) hi = closes[i]!;
  }
  return hi;
}

await runBars({
  onBatch(state: BarsState, batch) {
    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar !== undefined) closes.push(BigInt(bar.c));

    // Warm-up batches cannot trade; keep building history.
    if (state.warmingUp) return [];

    // Already holding: ride it to the end (the replay flattens at the last
    // close). No take profit, no stop loss — every exit here would pay a
    // round trip and miss the drift.
    if (state.positions.get(SYMBOL) !== undefined) return [];

    // No new entry in the last 30 scored bars: it cannot build a gain
    // before the end-of-window flatten, so it would only pay flattening fees.
    const firstScoredSeq = state.warmupBars;
    const scoredBar = state.seq - firstScoredSeq;
    if (scoredBar >= WINDOW_BARS - NO_ENTRY_LAST_BARS) return [];

    // Late fallback: guarantee the 1-trade guardrail on a window so smooth
    // it never dipped 50 bps in 20 hours.
    if (!traded && scoredBar >= FALLBACK_BAR) {
      const cash = state.cash;
      if (cash < BigInt(state.hello.fees.min_notional_quote_units)) return [];
      console.error(`seq ${state.seq}: late fallback, buying ${cash}`);
      traded = true;
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput];
    }

    if (closes.length < LOOKBACK_BARS) return [];

    const close = closes[closes.length - 1]!;
    const hi = highestClose();
    // close <= hi * (1 - DIP_BPS/10000), in integers: close * 10000 <= hi * 9950.
    if (close * 10000n <= hi * BigInt(10000 - DIP_BPS)) {
      const cash = state.cash;
      if (cash < BigInt(state.hello.fees.min_notional_quote_units)) return [];
      console.error(`seq ${state.seq}: dip entry, close ${close} vs 60-bar high ${hi}, buying ${cash}`);
      traded = true;
      return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS } satisfies BuyInput];
    }
    return [];
  },
});
