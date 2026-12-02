[![BTC race 24h](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![Rank](https://make.fun/badge/btc-race-24h-20261201-1800/rooneynft/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![Reward](https://make.fun/badge/btc-race-24h-20261201-1800/rooneynft/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

# BTC Race 24H — SwingCatcher dip buyer

A trading bot for the [BTC race 24h](https://make.fun/bounty/btc-race-24h-20261201-1800) contest on make.fun: race a BTC trading bot live for 24 hours on 1-minute cbBTC bars from the Orca Whirlpool pool. Starts with $1,000 paper USDC, long only, no leverage.

## How it works

- **Entry:** the close falls at least 50 bps below the highest close of the last 60 bars (one hour). Buy all-in.
- **Exit:** the whole position — take profit at +2% over cost, stop loss at −1.5% under cost. No trailing stop, no partial exit.
- **No new entry** in the last 30 bars of the window.
- **Late fallback:** if no trade has happened by bar 1200, buy all-in and hold, so the 1-trade race guardrail is always met.

## Result on the dev window

Local grade (official harness, `grade-local`): TBD — to be filled after grading.

## Run it

Node 22, TypeScript through Node's type stripping (erasable syntax only). The grader runs `node /bot/main.ts`; `vendor/makefun-bars.ts` is a byte-identical copy of the kit's SDK shim.
