export type DrawdownMode = 'static' | 'trailing' | 'eod'
export type TradeSide = 'Long' | 'Short'

export interface Trade {
  id: string
  date: string
  symbol: string
  side: TradeSide
  entry: number
  exit: number
  size: number
  pnl: number
  risk: number
  notes: string
}

export interface LotSizeConstraints {
  lotStep: number
  minLotSize: number
  maxLotSize: number
}

export interface Rules {
  initialBalance: number
  dailyLossLimit: number
  maxDrawdown: number
  profitLockFloor: number
  profitTarget: number
  consistencyLimit: number
  drawdownMode: DrawdownMode
  lotStep: number
  minLotSize: number
  maxLotSize: number
}

export interface RiskMetrics {
  balance: number
  equity: number
  dayStartEquity: number
  dailyDrawdown: number
  dailyRemaining: number
  maxDrawdown: number
  maxRemaining: number
  drawdownFloor: number
  totalProfit: number
  targetProgress: number
  bestDay: number
  bestDayShare: number
  consistencyRemaining: number
  currentDayProfit: number
}

export interface PositionSize {
  riskAmount: number
  actualRisk: number
  lots: number
  ounces: number
}

export interface RiskReward {
  risk: number
  reward: number
  ratio: number
}

export const emptyRules: Rules = {
  initialBalance: 0,
  dailyLossLimit: 0,
  maxDrawdown: 0,
  profitLockFloor: 0,
  profitTarget: 0,
  consistencyLimit: 0.4,
  drawdownMode: 'eod',
  lotStep: 0.01,
  minLotSize: 0.01,
  maxLotSize: 100,
}

export function getRiskMetrics(
  trades: Trade[],
  rules: Rules,
  floatingPnl = 0,
  today = localDate(),
): RiskMetrics {
  const ordered = [...trades].sort((a, b) => a.date.localeCompare(b.date))
  const totalProfit = ordered.reduce((sum, trade) => sum + trade.pnl, 0)
  const balance = rules.initialBalance + totalProfit
  const equity = balance + floatingPnl
  const currentDayProfit = ordered
    .filter((trade) => trade.date === today)
    .reduce((sum, trade) => sum + trade.pnl, 0)
  const dayStartEquity =
    rules.initialBalance +
    ordered.filter((trade) => trade.date < today).reduce((sum, trade) => sum + trade.pnl, 0)
  const dailyDrawdown = Math.max(0, dayStartEquity - equity)

  let highWatermark = rules.initialBalance
  let runningBalance = rules.initialBalance
  let eodHighWatermark = rules.initialBalance
  let previousDay = ''

  for (const trade of ordered) {
    if (previousDay && trade.date !== previousDay) {
      if (previousDay < today) eodHighWatermark = Math.max(eodHighWatermark, runningBalance)
    }
    runningBalance += trade.pnl
    highWatermark = Math.max(highWatermark, runningBalance)
    previousDay = trade.date
  }
  if (previousDay && previousDay < today) {
    eodHighWatermark = Math.max(eodHighWatermark, runningBalance)
  }

  const referenceBalance =
    rules.drawdownMode === 'static'
      ? rules.initialBalance
      : rules.drawdownMode === 'trailing'
        ? highWatermark
        : eodHighWatermark
  const calculatedFloor =
    rules.drawdownMode === 'static'
      ? rules.initialBalance - rules.maxDrawdown
      : Math.max(rules.initialBalance, referenceBalance) - rules.maxDrawdown
  const drawdownFloor =
    rules.drawdownMode === 'static'
      ? calculatedFloor
      : rules.profitLockFloor > 0
        ? Math.max(calculatedFloor, rules.profitLockFloor)
        : calculatedFloor
  const maxRemaining = equity - drawdownFloor
  const maxDrawdown = Math.max(0, rules.maxDrawdown - maxRemaining)
  const bestDay = Math.max(
    0,
    ...[...new Set(ordered.map((trade) => trade.date))].map((date) =>
      ordered.filter((trade) => trade.date === date).reduce((sum, trade) => sum + trade.pnl, 0),
    ),
  )
  const bestDayShare = totalProfit > 0 ? bestDay / totalProfit : 0
  const consistencyRemaining =
    rules.consistencyLimit > 0
      ? Math.max(0, rules.consistencyLimit * Math.max(0, totalProfit) - bestDay)
      : 0

  return {
    balance,
    equity,
    dayStartEquity,
    dailyDrawdown,
    dailyRemaining: rules.dailyLossLimit - dailyDrawdown,
    maxDrawdown,
    maxRemaining,
    drawdownFloor,
    totalProfit,
    targetProgress:
      rules.profitTarget > 0
        ? Math.min(100, Math.max(0, (totalProfit / rules.profitTarget) * 100))
        : 0,
    bestDay,
    bestDayShare,
    consistencyRemaining,
    currentDayProfit,
  }
}

export function calculatePositionSize(
  balance: number,
  riskPercent: number,
  entry: number,
  stop: number,
  contractSize = 100,
  constraints: LotSizeConstraints = { lotStep: 0.01, minLotSize: 0.01, maxLotSize: 100 },
): PositionSize | null {
  const distance = Math.abs(entry - stop)
  const { lotStep, minLotSize, maxLotSize } = constraints
  if (
    ![balance, riskPercent, entry, stop, contractSize].every(Number.isFinite) ||
    balance <= 0 ||
    riskPercent <= 0 ||
    distance <= 0 ||
    contractSize <= 0 ||
    !Number.isFinite(lotStep) ||
    !Number.isFinite(minLotSize) ||
    !Number.isFinite(maxLotSize) ||
    lotStep <= 0 ||
    minLotSize <= 0 ||
    maxLotSize < minLotSize
  ) return null
  const riskAmount = (balance * riskPercent) / 100
  const balanceFraction = toFraction(balance)
  const riskFraction = toFraction(riskPercent)
  const entryFraction = toFraction(entry)
  const stopFraction = toFraction(stop)
  const contractFraction = toFraction(contractSize)
  const stepFraction = toFraction(lotStep)
  const minimumFraction = toFraction(minLotSize)
  const maximumFraction = toFraction(maxLotSize)
  if (
    !balanceFraction ||
    !riskFraction ||
    !entryFraction ||
    !stopFraction ||
    !contractFraction ||
    !stepFraction ||
    !minimumFraction ||
    !maximumFraction
  ) return null

  const distanceNumerator =
    entryFraction.numerator * stopFraction.denominator -
    stopFraction.numerator * entryFraction.denominator
  const positiveDistanceNumerator = distanceNumerator < 0n ? -distanceNumerator : distanceNumerator
  const distanceDenominator = entryFraction.denominator * stopFraction.denominator
  const rawLotsNumerator =
    balanceFraction.numerator *
    riskFraction.numerator *
    distanceDenominator *
    contractFraction.denominator *
    stepFraction.denominator
  const rawLotsDenominator =
    balanceFraction.denominator *
    riskFraction.denominator *
    100n *
    positiveDistanceNumerator *
    contractFraction.numerator *
    stepFraction.numerator
  const rawUnits = rawLotsNumerator / rawLotsDenominator
  const maxUnits =
    (maximumFraction.numerator * stepFraction.denominator) /
    (maximumFraction.denominator * stepFraction.numerator)
  const lotUnits = rawUnits < maxUnits ? rawUnits : maxUnits
  const lotsNumerator = lotUnits * stepFraction.numerator
  if (
    lotUnits <= 0n ||
    lotsNumerator * minimumFraction.denominator <
      minimumFraction.numerator * stepFraction.denominator
  ) return null

  const lots = Number(lotsNumerator) / Number(stepFraction.denominator)
  const actualRisk = lots * distance * contractSize
  if (!Number.isFinite(lots) || !Number.isFinite(actualRisk) || !Number.isFinite(riskAmount)) return null
  return { riskAmount, actualRisk, lots, ounces: lots * contractSize }
}

function decimalPlaces(value: number): number {
  const [mantissa, exponentText] = value.toString().toLowerCase().split('e')
  const exponent = exponentText ? Number(exponentText) : 0
  const fractionLength = mantissa.split('.')[1]?.length ?? 0
  return Math.min(8, Math.max(0, fractionLength - exponent))
}

export function formatLotSize(lots: number, lotStep: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: decimalPlaces(lotStep),
  }).format(lots)
}

interface Fraction {
  numerator: bigint
  denominator: bigint
}

function toFraction(value: number): Fraction | null {
  if (!Number.isFinite(value)) return null
  const [mantissa, exponentText] = value.toString().toLowerCase().split('e')
  const exponent = exponentText ? Number(exponentText) : 0
  const negative = mantissa.startsWith('-')
  const unsignedMantissa = negative ? mantissa.slice(1) : mantissa
  const [integerPart, fractionalPart = ''] = unsignedMantissa.split('.')
  let numerator = BigInt(`${integerPart}${fractionalPart}`)
  let denominator = 10n ** BigInt(fractionalPart.length)
  if (exponent > 0) numerator *= 10n ** BigInt(exponent)
  if (exponent < 0) denominator *= 10n ** BigInt(-exponent)
  if (negative) numerator = -numerator
  return { numerator, denominator }
}

export function calculateRiskReward(entry: number, stop: number, target: number, side: TradeSide): RiskReward | null {
  const risk = side === 'Long' ? entry - stop : stop - entry
  const reward = side === 'Long' ? target - entry : entry - target
  if (risk <= 0 || reward <= 0) return null
  return { risk, reward, ratio: reward / risk }
}

export function localDate(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseTradesCsv(csv: string): Omit<Trade, 'id'>[] {
  const rows = parseCsvRows(csv.trim().replace(/^\uFEFF/, ''))
  if (rows.length < 2) throw new Error('The CSV needs a header and at least one trade.')
  const headers = rows[0].map((header) => header.trim().toLowerCase())
  const required = ['date', 'symbol', 'side', 'entry', 'exit', 'size', 'pnl', 'risk']
  const indexes = Object.fromEntries(headers.map((header, index) => [header, index]))
  const missing = required.filter((header) => indexes[header] === undefined)
  if (missing.length) throw new Error(`Missing CSV columns: ${missing.join(', ')}.`)

  return rows.slice(1).map((row, index) => {
    const field = (name: string) => row[indexes[name]]?.trim() ?? ''
    const side = field('side')
    const trade = {
      date: field('date'),
      symbol: field('symbol'),
      side: side as TradeSide,
      entry: Number(field('entry')),
      exit: Number(field('exit')),
      size: Number(field('size')),
      pnl: Number(field('pnl')),
      risk: Number(field('risk')),
      notes: indexes.notes === undefined ? '' : row[indexes.notes]?.trim() ?? '',
    }
    if (
      !isIsoDate(trade.date) ||
      !trade.symbol ||
      !['Long', 'Short'].includes(trade.side) ||
      ![trade.entry, trade.exit, trade.size, trade.pnl, trade.risk].every(Number.isFinite) ||
      trade.entry < 0 ||
      trade.exit < 0 ||
      trade.size <= 0 ||
      trade.risk < 0
    ) {
      throw new Error(`Invalid trade on CSV row ${index + 2}.`)
    }
    return trade
  })
}

export function tradesToCsv(trades: Trade[]): string {
  const headers = ['date', 'symbol', 'side', 'entry', 'exit', 'size', 'pnl', 'risk', 'notes']
  const rows = trades.map((trade) =>
    headers.map((header) => csvCell(trade[header as keyof Trade])).join(','),
  )
  return [headers.join(','), ...rows].join('\r\n')
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function parseCsvRows(csv: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index]
    if (quoted && character === '"' && csv[index + 1] === '"') {
      cell += '"'
      index += 1
    } else if (character === '"') {
      quoted = !quoted
    } else if (!quoted && character === ',') {
      row.push(cell)
      cell = ''
    } else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && csv[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((item) => item !== '')) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += character
    }
  }
  if (quoted) throw new Error('The CSV contains an unclosed quoted field.')
  row.push(cell)
  if (row.some((item) => item !== '')) rows.push(row)
  return rows
}
