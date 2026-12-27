import { describe, expect, it } from 'vitest'
import {
  calculatePositionSize,
  calculateRiskReward,
  emptyRules,
  formatLotSize,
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
    const staticMetrics = getRiskMetrics(history, { ...base, drawdownMode: 'static' }, 0, '2026-01-03')
    const trailingMetrics = getRiskMetrics(history, { ...base, drawdownMode: 'trailing' }, 0, '2026-01-03')
    const eodMetrics = getRiskMetrics(history, { ...base, drawdownMode: 'eod' }, 0, '2026-01-03')
    expect(staticMetrics.drawdownFloor).toBe(8_000)
    expect(trailingMetrics.drawdownFloor).toBe(11_000)
    expect(trailingMetrics.maxRemaining).toBe(1_400)
    expect(trailingMetrics.maxDrawdown).toBe(600)
    const breached = getRiskMetrics(history, { ...base, drawdownMode: 'trailing' }, -2_000, '2026-01-03')
    expect(breached.maxRemaining).toBe(-600)
    expect(breached.maxDrawdown).toBe(2_600)
    expect(eodMetrics.drawdownFloor).toBe(10_400)
  })

  it('keeps the initial-balance trailing floor and applies an optional profit-lock floor', () => {
    const base = { ...emptyRules, initialBalance: 10_000, maxDrawdown: 2_000, drawdownMode: 'trailing' as const }
    const belowInitial = [{ ...trades[0], pnl: -500 }]
    expect(getRiskMetrics(belowInitial, base, 0, '2026-01-02').drawdownFloor).toBe(8_000)

    const profitable = [{ ...trades[0], pnl: 3_000 }]
    expect(getRiskMetrics(profitable, { ...base, profitLockFloor: 11_500 }, 0, '2026-01-02').drawdownFloor).toBe(11_500)
  })

  it('excludes the current unfinished day from the EOD trailing floor', () => {
    const history = [
      { ...trades[0], date: '2026-01-01', pnl: 1_500 },
      { ...trades[1], date: '2026-01-02', pnl: 5_000 },
    ]
    const metrics = getRiskMetrics(
      history,
      { ...emptyRules, initialBalance: 10_000, maxDrawdown: 2_000, drawdownMode: 'eod' },
      0,
      '2026-01-02',
    )
    expect(metrics.drawdownFloor).toBe(9_500)
    expect(metrics.maxRemaining).toBe(7_000)
  })

  it('rejects invalid risk inputs and respects long and short direction', () => {
    expect(calculatePositionSize(50_000, 1, 2_000, 1_990)).toMatchObject({ riskAmount: 500, lots: 0.5, ounces: 50 })
    expect(calculatePositionSize(50_000, 1, 2_000, 2_000)).toBeNull()
    expect(calculateRiskReward(2_000, 1_990, 2_020, 'Long')?.ratio).toBe(2)
    expect(calculateRiskReward(2_000, 2_010, 1_980, 'Short')?.ratio).toBe(2)
    expect(calculateRiskReward(2_000, 2_010, 2_020, 'Long')).toBeNull()
  })

  it('rounds position sizes down to the configured broker lot step', () => {
    const position = calculatePositionSize(5_900, 1, 2_000, 1_999, 100, {
      lotStep: 0.1,
      minLotSize: 0.1,
      maxLotSize: 10,
    })
    expect(position).toMatchObject({ lots: 0.5, ounces: 50 })
  })

  it('does not round a raw size just below the next lot step upward', () => {
    const balance = 2_999.999999999999
    const riskAmount = (balance * 1) / 100
    const rawLots = riskAmount / 100
    const position = calculatePositionSize(balance, 1, 2_000, 1_999, 100, {
      lotStep: 0.1,
      minLotSize: 0.01,
      maxLotSize: 10,
    })
    expect(rawLots).toBeLessThan(0.3)
    expect(position?.lots).toBe(0.2)
    expect(position?.lots).toBeLessThanOrEqual(rawLots)
  })

  it('caps the rounded position size at the maximum broker lot size', () => {
    const position = calculatePositionSize(5_900, 1, 2_000, 1_999, 100, {
      lotStep: 0.1,
      minLotSize: 0.1,
      maxLotSize: 0.35,
    })
    expect(position).toMatchObject({ lots: 0.3, ounces: 30 })
  })

  it('preserves exact 0.29 lot sizes without floating-point under-rounding', () => {
    const position = calculatePositionSize(2_900, 1, 2_000, 1_999, 100, {
      lotStep: 0.01,
      minLotSize: 0.01,
      maxLotSize: 10,
    })
    expect(position?.lots).toBe(0.29)
  })

  it('formats lot sizes to the broker step precision', () => {
    expect(formatLotSize(0.016, 0.001)).toBe('0.016')
  })

  it('reports requested risk and actual risk after lot-step rounding', () => {
    const position = calculatePositionSize(5_999, 1, 2_000, 1_999, 100, {
      lotStep: 0.1,
      minLotSize: 0.1,
      maxLotSize: 10,
    })
    expect(position?.riskAmount).toBeCloseTo(59.99)
    expect(position?.actualRisk).toBe(50)
  })

  it('rejects positions below the minimum lot size and invalid broker limits', () => {
    expect(calculatePositionSize(990, 1, 2_000, 1_999, 100, {
      lotStep: 0.01,
      minLotSize: 0.1,
      maxLotSize: 10,
    })).toBeNull()
    expect(calculatePositionSize(5_000, 1, 2_000, 1_990, 100, {
      lotStep: 0,
      minLotSize: 0.01,
      maxLotSize: 10,
    })).toBeNull()
    expect(calculatePositionSize(5_000, 1, 2_000, 1_990, 100, {
      lotStep: 0.01,
      minLotSize: 0.1,
      maxLotSize: 0.05,
    })).toBeNull()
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
