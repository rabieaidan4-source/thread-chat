import { runBars, type BarsState, type Batch, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const INITIAL_NOTIONAL = 1_000_000_000n;
const MIN_BUY = 100_000_000n;
const TRIM_PERCENT = 15n;
const MAX_CYCLES = 11;
const CYCLE_INTERVAL = 16;
const MAX_SLIPPAGE_BPS = 100;

type Purpose = 'initial' | 'trim' | 'rebuild';

let pending: { id: string; purpose: Purpose } | null = null;
let nextClientId = 1;
let started = false;
let rebuilding = false;
let cycles = 0;
let nextTrimSeq = 0;

function nextId(): string {
  return `bot-${nextClientId++}`;
}

function buyFromCash(state: BarsState, purpose: Purpose): BuyInput[] {
  let notional = INITIAL_NOTIONAL;
  if (state.cash < notional) notional = state.cash;
  const room = state.weightRoom(SYMBOL);
  if (room < notional) notional = room;
  if (notional < MIN_BUY || notional < BigInt(state.hello.fees.min_notional_quote_units)) return [];

  const id = nextId();
  pending = { id, purpose };
  return [{
    side: 'buy',
    symbol: SYMBOL,
    notional_quote_units: notional,
    max_slippage_bps: MAX_SLIPPAGE_BPS,
    client_id: id,
  }];
}

function trimPosition(state: BarsState): SellInput[] {
  const position = state.positions.get(SYMBOL);
  if (position === undefined) return [];

  let qty = (position.qty * TRIM_PERCENT) / 100n;
  if (qty === 0n) qty = position.qty;
  const minimum = BigInt(state.hello.fees.min_notional_quote_units);
  if (state.value(SYMBOL, qty) < minimum) qty = position.qty;

  const id = nextId();
  pending = { id, purpose: 'trim' };
  return [{
    side: 'sell',
    symbol: SYMBOL,
    qty,
    max_slippage_bps: MAX_SLIPPAGE_BPS,
    client_id: id,
  }];
}

await runBars({
  onBatch(state: BarsState, batch: Batch) {
    const outstanding = pending;
    if (outstanding !== null) {
      const fill = batch.fills.find((item) => item.client_id === outstanding.id);
      if (fill !== undefined) {
        const purpose = outstanding.purpose;
        pending = null;
        if (fill.status === 'filled') {
          if (purpose === 'initial') {
            started = true;
            nextTrimSeq = batch.seq + CYCLE_INTERVAL;
          } else if (purpose === 'trim') {
            cycles += 1;
            rebuilding = true;
          } else {
            rebuilding = false;
            nextTrimSeq = batch.seq + CYCLE_INTERVAL;
          }
        } else if (purpose === 'trim') {
          nextTrimSeq = batch.seq + 1;
        } else if (purpose === 'rebuild') {
          rebuilding = true;
        }
      }
    }

    if (state.warmingUp || pending !== null) return [];
    if (!batch.bars.some((bar) => bar.symbol === SYMBOL)) return [];

    if (!started) return buyFromCash(state, 'initial');
    if (rebuilding) return buyFromCash(state, 'rebuild');
    if (cycles < MAX_CYCLES && batch.seq >= nextTrimSeq) return trimPosition(state);
    return [];
  },
});
