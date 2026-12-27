import { describe, expect, it } from 'vitest'
import {
  calculatePositionSize,
  calculateRiskReward,
  emptyRules,
  getRiskMetrics,
  parseTradesCsv,
  tradesToCsv,
  type Trade,
} from './domain'

const trades: Trade[] = [
  {
    id: '1',
    date: '2026-01-01',
    symbol: 'XAUUSD',
    side: 'Long',
    entry: 2000,
    exit: 2010,
    size: 0.2,
    pnl: 200,
    risk: 100,
    notes: 'first, "clean" trade',
  },
  {
    id: '2',
    date: '2026-01-02',
    symbol: 'XAUUSD',
    side: 'Short',
    entry: 2010,
    exit: 2005,
    size: 0.1,
    pnl: -50,
    risk: 75,
    notes: '',
  },
]

describe('risk calculations', () => {
  it('calculates account, daily loss, profit target, and consistency metrics', () => {
    const metrics = getRiskMetrics(
      trades,
      { ...emptyRules, initialBalance: 10_000, dailyLossLimit: 500, profitTarget: 1_000 },
      0,
      '2026-01-02',
    )
    expect(metrics.balance).toBe(10_150)
    expect(metrics.dailyDrawdown).toBe(50)
    expect(metrics.dailyRemaining).toBe(450)
    expect(metrics.targetProgress).toBe(15)
    expect(metrics.bestDayShare).toBeCloseTo(4 / 3)
  })

  it('distinguishes static, intraday trailing, and end-of-day drawdown floors', () => {
    const history = [
      { ...trades[0], pnl: 3_000 },
      { ...trades[1], date: '2026-01-01', pnl: -600 },
    ]
    const base = { ...emptyRules, initialBalance: 10_000, maxDrawdown: 2_000 }
    expect(getRiskMetrics(history, { ...base, drawdownMode: 'static' }, 0, '2026-01-03').drawdownFloor).toBe(8_000)
    expect(getRiskMetrics(history, { ...base, drawdownMode: 'trailing' }, 0, '2026-01-03').drawdownFloor).toBe(11_000)
    expect(getRiskMetrics(history, { ...base, drawdownMode: 'eod' }, 0, '2026-01-03').drawdownFloor).toBe(10_400)
  })

  it('rejects invalid risk inputs and respects long and short direction', () => {
    expect(calculatePositionSize(50_000, 1, 2_000, 1_990)).toMatchObject({ riskAmount: 500, lots: 0.5, ounces: 50 })
    expect(calculatePositionSize(50_000, 1, 2_000, 2_000)).toBeNull()
    expect(calculateRiskReward(2_000, 1_990, 2_020, 'Long')?.ratio).toBe(2)
    expect(calculateRiskReward(2_000, 2_010, 1_980, 'Short')?.ratio).toBe(2)
    expect(calculateRiskReward(2_000, 2_010, 2_020, 'Long')).toBeNull()
  })

  it('round-trips quoted notes through CSV and reports invalid trade rows', () => {
    const csv = tradesToCsv(trades)
    expect(parseTradesCsv(csv)).toEqual(trades.map(({ id: _id, ...trade }) => trade))
    expect(() => parseTradesCsv('date,symbol\n2026-01-01,XAUUSD')).toThrow('Missing CSV columns')
    expect(() =>
      parseTradesCsv('date,symbol,side,entry,exit,size,pnl,risk\nbad,XAUUSD,Long,1,2,1,1,1'),
    ).toThrow('Invalid trade')
  })
})
