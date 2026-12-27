import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleHelp,
  FileDown,
  FileUp,
  Gauge,
  LayoutDashboard,
  Menu,
  Plus,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'
import {
  calculatePositionSize,
  calculateRiskReward,
  emptyRules,
  formatLotSize,
  getRiskMetrics,
  localDate,
  parseTradesCsv,
  tradesToCsv,
  type DrawdownMode,
  type Rules,
  type Trade,
  type TradeSide,
} from './domain'

type Page = 'Overview' | 'Trade journal' | 'Calculators' | 'Account rules'
interface AppState {
  rules: Rules
  trades: Trade[]
  floatingPnl: number
}

const initialState: AppState = { rules: emptyRules, trades: [], floatingPnl: 0 }
const EquityChart = lazy(() => import('./EquityChart'))
const navigation: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Trade journal', icon: BarChart3 },
  { name: 'Calculators', icon: Gauge },
  { name: 'Account rules', icon: SlidersHorizontal },
]
const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const preciseCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
function readState(): { data: AppState; error?: string } {
  try {
    const saved = localStorage.getItem('equity-replay:v1')
    if (!saved) return { data: initialState }
    const parsed: unknown = JSON.parse(saved)
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !('rules' in parsed) ||
      !('trades' in parsed) ||
      !Array.isArray(parsed.trades)
    ) {
      return { data: initialState, error: 'Saved workspace data has an unsupported format and was not overwritten.' }
    }
    const candidate = parsed as Partial<AppState>
    return {
      data: {
        rules: { ...emptyRules, ...candidate.rules },
        trades: candidate.trades as Trade[],
        floatingPnl: Number.isFinite(candidate.floatingPnl) ? candidate.floatingPnl! : 0,
      },
    }
  } catch {
    return { data: initialState, error: 'Saved workspace data could not be read and was not overwritten.' }
  }
}

function money(value: number, precise = false): string {
  return (precise ? preciseCurrency : currency).format(value)
}

function App() {
  const [stored] = useState(readState)
  const [data, setData] = useState<AppState>(stored.data)
  const [page, setPage] = useState<Page>('Overview')
  const [notice, setNotice] = useState(stored.error ?? '')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const today = localDate()
  const lastSavedData = useRef(data)
  const metrics = useMemo(
    () => getRiskMetrics(data.trades, data.rules, data.floatingPnl, today),
    [data, today],
  )

  useEffect(() => {
    if (lastSavedData.current === data) return
    lastSavedData.current = data
    try {
      localStorage.setItem('equity-replay:v1', JSON.stringify(data))
    } catch {
      setNotice('Your browser could not save this update. Check local storage permissions.')
    }
  }, [data])

  const setRules = (rules: Rules) => setData((current) => ({ ...current, rules }))
  const setFloatingPnl = (floatingPnl: number) => setData((current) => ({ ...current, floatingPnl }))

  const addTrade = (trade: Omit<Trade, 'id'>) => {
    setData((current) => ({
      ...current,
      trades: [{ ...trade, id: crypto.randomUUID() }, ...current.trades],
    }))
    setNotice('Trade added to your local journal.')
    setPage('Trade journal')
  }

  const removeTrade = (id: string) => {
    setData((current) => ({ ...current, trades: current.trades.filter((trade) => trade.id !== id) }))
    setNotice('Trade removed.')
  }

  const exportCsv = () => {
    const blob = new Blob([tradesToCsv(data.trades)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `equity-replay-trades-${today}.csv`
    link.click()
    URL.revokeObjectURL(url)
    setNotice(`${data.trades.length} journal ${data.trades.length === 1 ? 'entry' : 'entries'} exported.`)
  }

  const importCsv = async (file: File) => {
    try {
      const imported = parseTradesCsv(await file.text())
      const newTrades = imported.map((trade) => ({ ...trade, id: crypto.randomUUID() }))
      setData((current) => {
        const existing = new Set(current.trades.map((trade) => trade.id))
        return {
          ...current,
          trades: [...newTrades.filter((trade) => !existing.has(trade.id)), ...current.trades],
        }
      })
      setNotice(`${newTrades.length} trade${newTrades.length === 1 ? '' : 's'} imported.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not read that CSV file.')
    }
  }

  const navigate = (nextPage: Page) => {
    setPage(nextPage)
    setMobileNavOpen(false)
  }

  return (
    <div className="min-h-screen bg-canvas text-white">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Activity size={18} strokeWidth={2.5} /></div>
          <span>equity<span className="brand-light">replay</span></span>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="space-y-1" aria-label="Main navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              className={`nav-link ${page === name ? 'nav-link-active' : ''}`}
              key={name}
              onClick={() => navigate(name)}
              type="button"
            >
              <Icon size={18} />
              <span>{name}</span>
              {name === 'Trade journal' && data.trades.length > 0 && (
                <span className="nav-count">{data.trades.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="privacy-card">
          <div className="privacy-icon"><ShieldCheck size={17} /></div>
          <div>
            <p className="text-sm font-medium text-white">Private by design</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">Your account stays in this browser. No sign-in or server.</p>
          </div>
        </div>
        <div className="sidebar-footer">
          <div className="avatar">ER</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">Local workspace</p>
            <p className="mt-0.5 text-xs text-muted">Personal account</p>
          </div>
          <button aria-label="Open account rules" className="icon-button" onClick={() => navigate('Account rules')} type="button">
            <Settings2 size={17} />
          </button>
        </div>
      </aside>
      {mobileNavOpen && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setMobileNavOpen(false)} type="button" />}

      <main className="main-shell">
        <header className="topbar">
          <button aria-label="Open navigation" className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} type="button">
            <Menu size={20} />
          </button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-separator">/</span><strong>{page}</strong></div>
          <div className="topbar-actions">
            <span className="live-status"><span className="status-dot" />Local data</span>
            <span className="topbar-divider" />
            <span className="topbar-date">{new Date(`${today}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
          </div>
        </header>

        <div className="page-content">
          {notice && (
            <div className="notice" role="status">
              <span>{notice}</span>
              <button aria-label="Dismiss notification" onClick={() => setNotice('')} type="button"><X size={15} /></button>
            </div>
          )}
          {page === 'Overview' && (
            <Overview
              data={data}
              metrics={metrics}
              today={today}
              onFloatingPnl={setFloatingPnl}
              onNavigate={navigate}
            />
          )}
          {page === 'Trade journal' && (
            <Journal
              trades={data.trades}
              onAdd={addTrade}
              onRemove={removeTrade}
              onImport={importCsv}
              onExport={exportCsv}
              today={today}
            />
          )}
          {page === 'Calculators' && <Calculators balance={metrics.equity} rules={data.rules} />}
          {page === 'Account rules' && <AccountRules rules={data.rules} onChange={setRules} />}
        </div>
        <footer className="page-footer">
          <span>Equity Replay <span className="footer-version">· risk desk</span></span>
          <span><ShieldCheck size={13} /> Stored locally on this device</span>
        </footer>
      </main>
    </div>
  )
}

function PageHeading({ eyebrow, title, description, action }: {
  eyebrow: string
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {action}
    </div>
  )
}

function Overview({ data, metrics, today, onFloatingPnl, onNavigate }: {
  data: AppState
  metrics: ReturnType<typeof getRiskMetrics>
  today: string
  onFloatingPnl: (value: number) => void
  onNavigate: (page: Page) => void
}) {
  const trades = [...data.trades].sort((a, b) => b.date.localeCompare(a.date))
  const curve = useMemo(() => {
    const ordered = [...data.trades].sort((a, b) => a.date.localeCompare(b.date))
    if (!ordered.length || data.rules.initialBalance <= 0) return []
    let balance = data.rules.initialBalance
    const points = [{ date: ordered[0].date, balance }]
    for (const trade of ordered) {
      balance += trade.pnl
      points.push({ date: trade.date, balance })
    }
    return points
  }, [data.trades, data.rules.initialBalance])
  const configured = data.rules.initialBalance > 0
  const dailyPercent = data.rules.dailyLossLimit > 0
    ? Math.min(100, Math.max(0, (metrics.dailyDrawdown / data.rules.dailyLossLimit) * 100))
    : 0
  const maxPercent = data.rules.maxDrawdown > 0
    ? Math.min(100, Math.max(0, (metrics.maxDrawdown / data.rules.maxDrawdown) * 100))
    : 0

  return (
    <>
      <PageHeading
        eyebrow={new Date(`${today}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()} title="Your risk desk" description="A clear view of your account health and trading limits."
        action={<button className="primary-button" onClick={() => onNavigate('Trade journal')} type="button"><Plus size={16} /> Log a trade</button>}
      />
      {!configured && (
        <div className="setup-callout">
          <div className="setup-icon"><Sparkles size={19} /></div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-white">Let’s set up your account</p>
            <p className="mt-1 text-sm text-muted">Add your starting balance and firm limits to see your risk metrics.</p>
          </div>
          <button className="setup-link" onClick={() => onNavigate('Account rules')} type="button">Configure account <ArrowRight size={15} /></button>
        </div>
      )}
      <div className="metric-grid">
        <MetricCard label="Account balance" value={configured ? money(metrics.balance) : '—'} detail={configured ? `${money(data.rules.initialBalance)} starting balance` : 'Set up account rules'} icon={<WalletIcon />} tone="neutral" />
        <MetricCard label="Current equity" value={configured ? money(metrics.equity) : '—'} detail={configured ? 'Includes open P&L' : 'No account connected'} icon={<TrendingUp size={17} />} tone="green">
          <div className="floating-pnl">
            <span>Open P&L</span>
            <span className="floating-input"><span>$</span><input aria-label="Open position unrealized profit or loss" type="number" value={data.floatingPnl || ''} placeholder="0" onChange={(event) => onFloatingPnl(Number(event.target.value) || 0)} /></span>
          </div>
        </MetricCard>
        <MetricCard label="Daily drawdown" value={configured ? money(metrics.dailyDrawdown) : '—'} detail={configured && data.rules.dailyLossLimit > 0 ? `${money(Math.max(0, metrics.dailyRemaining))} remaining` : 'Daily limit not set'} icon={<ArrowDownRight size={18} />} tone={metrics.dailyRemaining <= 0 && data.rules.dailyLossLimit > 0 ? 'red' : 'neutral'}>
          <ProgressBar value={dailyPercent} tone={dailyPercent > 80 ? 'red' : 'green'} />
        </MetricCard>
        <MetricCard label="Max drawdown" value={configured ? money(metrics.maxDrawdown) : '—'} detail={configured && data.rules.maxDrawdown > 0 ? `${money(metrics.maxRemaining)} remaining` : 'Maximum limit not set'} icon={<ShieldCheck size={17} />} tone={metrics.maxRemaining <= 0 && data.rules.maxDrawdown > 0 ? 'red' : 'neutral'}>
          <ProgressBar value={maxPercent} tone={maxPercent > 80 ? 'red' : 'green'} />
        </MetricCard>
      </div>

      <div className="dashboard-grid">
        <section className="surface chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Equity curve</h2>
              <p>Account balance over time</p>
            </div>
            <div className="chart-legend"><span><i className="legend-dot" /> Balance</span><span className="chart-period">ALL TIME <ChevronDown size={13} /></span></div>
          </div>
          {curve.length > 1 ? (
            <div className="chart-wrap">
              <Suspense fallback={<div className="chart-loading">Loading equity curve…</div>}>
                <EquityChart data={curve} />
              </Suspense>
            </div>
          ) : (
            <div className="chart-empty">
              <div className="empty-chart-icon"><TrendingUp size={22} /></div>
              <p className="font-medium text-white">{curve.length ? 'Add more trades to see your curve' : 'Your equity curve starts here'}</p>
              <p className="mt-1 max-w-xs text-center text-sm leading-relaxed text-muted">Log your first trade and track how your account performs over time.</p>
              <button className="text-button mt-4" onClick={() => onNavigate('Trade journal')} type="button">Open trade journal <ArrowRight size={14} /></button>
            </div>
          )}
          <div className="chart-footer">
            <div><span className="footer-label">NET PROFIT</span><strong className={metrics.totalProfit >= 0 ? 'text-accent' : 'text-red'}>{configured ? money(metrics.totalProfit) : '—'}</strong></div>
            <div><span className="footer-label">PROFIT TARGET</span><strong>{configured && data.rules.profitTarget > 0 ? `${decimal.format(metrics.targetProgress)}%` : '—'}</strong></div>
            <div><span className="footer-label">TRADES LOGGED</span><strong>{data.trades.length}</strong></div>
          </div>
        </section>

        <div className="side-panels">
          <section className="surface progress-panel">
            <div className="panel-heading compact">
              <div><h2>Profit target</h2><p>Progress to your goal</p></div>
              <div className="panel-icon"><Target size={17} /></div>
            </div>
            {configured && data.rules.profitTarget > 0 ? (
              <>
                <div className="target-numbers"><strong>{money(Math.max(0, metrics.totalProfit))}</strong><span>of {money(data.rules.profitTarget)}</span></div>
                <ProgressBar value={metrics.targetProgress} tone="green" large />
                <div className="target-footer"><span>{decimal.format(metrics.targetProgress)}% complete</span><span>{money(Math.max(0, data.rules.profitTarget - metrics.totalProfit))} to go</span></div>
              </>
            ) : (
              <div className="compact-empty">Set a profit target in <button className="inline-link" onClick={() => onNavigate('Account rules')} type="button">account rules</button> to track your progress.</div>
            )}
          </section>

          <section className="surface consistency-panel">
            <div className="panel-heading compact">
              <div><h2>Best day consistency</h2><p>Share of total net profit</p></div>
              <button aria-label="View consistency calculator" className="icon-button subtle" onClick={() => onNavigate('Calculators')} type="button"><CircleHelp size={16} /></button>
            </div>
            <div className="consistency-row"><span>Best trading day</span><strong>{configured ? money(metrics.bestDay) : '—'}</strong></div>
            <div className="consistency-row"><span>Best day share</span><strong className={metrics.bestDayShare > data.rules.consistencyLimit && metrics.totalProfit > 0 ? 'text-red' : 'text-white'}>{configured ? `${decimal.format(metrics.bestDayShare * 100)}%` : '—'}</strong></div>
            <div className="consistency-meter">
              <div className="meter-track"><span style={{ width: `${Math.min(100, metrics.bestDayShare * 100)}%` }} /></div>
              <span className="meter-caption">Limit {decimal.format(data.rules.consistencyLimit * 100)}%</span>
            </div>
          </section>
        </div>
      </div>

      <section className="surface recent-panel">
        <div className="panel-heading">
          <div><h2>Recent trades</h2><p>Your latest journal entries</p></div>
          {trades.length > 0 && <button className="text-button" onClick={() => onNavigate('Trade journal')} type="button">View all <ArrowRight size={14} /></button>}
        </div>
        {trades.length > 0 ? (
          <TradeTable trades={trades.slice(0, 4)} onRemove={() => undefined} compact />
        ) : (
          <div className="recent-empty"><span className="recent-empty-icon"><BarChart3 size={17} /></span><div><p className="text-sm font-medium text-white">No trades yet</p><p className="mt-1 text-xs text-muted">Your recent trades will appear here.</p></div><button className="secondary-button ml-auto" onClick={() => onNavigate('Trade journal')} type="button"><Plus size={14} /> Add your first trade</button></div>
        )}
      </section>
    </>
  )
}

function WalletIcon() {
  return <div className="wallet-glyph"><span /></div>
}

function MetricCard({ label, value, detail, icon, tone, children }: {
  label: string
  value: string
  detail: string
  icon: ReactNode
  tone: 'neutral' | 'green' | 'red'
  children?: ReactNode
}) {
  return (
    <section className="surface metric-card">
      <div className="metric-top"><span>{label}</span><span className={`metric-icon metric-${tone}`}>{icon}</span></div>
      <div className="metric-value">{value}</div>
      <p className="metric-detail">{detail}</p>
      {children}
    </section>
  )
}

function ProgressBar({ value, tone, large = false }: { value: number; tone: 'green' | 'red'; large?: boolean }) {
  return <div className={`progress-track ${large ? 'progress-track-large' : ''}`}><span className={`progress-fill progress-${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>
}

function TradeTable({ trades, onRemove, compact = false }: { trades: Trade[]; onRemove: (id: string) => void; compact?: boolean }) {
  return (
    <div className="table-scroll">
      <table className="trade-table">
        <thead><tr><th>DATE</th><th>INSTRUMENT</th><th>SIDE</th><th>ENTRY → EXIT</th><th>SIZE</th><th>RISK</th><th>NET P&L</th>{!compact && <th aria-label="Actions" />}</tr></thead>
        <tbody>{trades.map((trade) => (
          <tr key={trade.id}>
            <td className="table-date">{formatDate(trade.date)}</td>
            <td><span className="instrument-name">{trade.symbol}</span></td>
            <td><span className={`side-pill ${trade.side === 'Long' ? 'side-long' : 'side-short'}`}><span />{trade.side}</span></td>
            <td className="table-numbers">{decimal.format(trade.entry)} <span className="table-arrow">→</span> {decimal.format(trade.exit)}</td>
            <td className="table-numbers">{decimal.format(trade.size)}</td>
            <td className="table-muted">{money(trade.risk)}</td>
            <td className={`pnl-value ${trade.pnl >= 0 ? 'pnl-positive' : 'pnl-negative'}`}>{trade.pnl >= 0 ? '+' : '−'}{money(Math.abs(trade.pnl))}</td>
            {!compact && <td><button aria-label={`Delete ${trade.symbol} trade from ${trade.date}`} className="icon-button delete-button" onClick={() => onRemove(trade.id)} type="button"><Trash2 size={15} /></button></td>}
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function Journal({ trades, onAdd, onRemove, onImport, onExport, today }: {
  trades: Trade[]
  onAdd: (trade: Omit<Trade, 'id'>) => void
  onRemove: (id: string) => void
  onImport: (file: File) => void
  onExport: () => void
  today: string
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState('')
  const visibleTrades = trades.filter((trade) =>
    `${trade.symbol} ${trade.side} ${trade.notes}`.toLowerCase().includes(filter.toLowerCase()),
  )
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const trade = {
      date: String(form.get('date')),
      symbol: String(form.get('symbol')).trim().toUpperCase(),
      side: String(form.get('side')) as TradeSide,
      entry: Number(form.get('entry')),
      exit: Number(form.get('exit')),
      size: Number(form.get('size')),
      pnl: Number(form.get('pnl')),
      risk: Number(form.get('risk')),
      notes: String(form.get('notes')).trim(),
    }
    if (!trade.symbol || trade.size <= 0 || trade.risk < 0 || !Number.isFinite(trade.pnl)) return
    onAdd(trade)
    event.currentTarget.reset()
    setShowForm(false)
  }

  return (
    <>
      <PageHeading
        eyebrow="PERFORMANCE" title="Trade journal" description="A private, searchable record of every position."
        action={<button className="primary-button" onClick={() => setShowForm((visible) => !visible)} type="button">{showForm ? <X size={16} /> : <Plus size={16} />}{showForm ? 'Close form' : 'Log a trade'}</button>}
      />
      {showForm && (
        <form className="surface trade-form" onSubmit={submit}>
          <div className="form-heading"><div><h2>New journal entry</h2><p>Record a closed trade and its realized P&L.</p></div><span className="form-private"><ShieldCheck size={14} /> Saved locally</span></div>
          <div className="form-grid">
            <Field label="Trade date"><input className="field-input" defaultValue={today} name="date" required type="date" /></Field>
            <Field label="Symbol"><input className="field-input" defaultValue="XAUUSD" name="symbol" placeholder="e.g. XAUUSD" required /></Field>
            <Field label="Direction"><select className="field-input" name="side"><option>Long</option><option>Short</option></select></Field>
            <Field label="Entry price"><input className="field-input" min="0" name="entry" placeholder="0.00" required step="any" type="number" /></Field>
            <Field label="Exit price"><input className="field-input" min="0" name="exit" placeholder="0.00" required step="any" type="number" /></Field>
            <Field label="Size (lots)"><input className="field-input" min="0.0001" name="size" placeholder="0.10" required step="any" type="number" /></Field>
            <Field label="Realized P&L ($)"><input className="field-input" name="pnl" placeholder="0.00" required step="any" type="number" /></Field>
            <Field label="Risk ($)"><input className="field-input" min="0" name="risk" placeholder="0.00" required step="any" type="number" /></Field>
            <Field label="Notes" wide><input className="field-input" name="notes" placeholder="Setup, execution, or review notes" /></Field>
          </div>
          <div className="form-actions"><span>Enter realized P&L as a positive or negative amount.</span><button className="primary-button" type="submit"><Check size={15} /> Save trade</button></div>
        </form>
      )}
      <section className="surface journal-panel">
        <div className="journal-toolbar">
          <div><h2>All trades <span className="count-pill">{trades.length}</span></h2><p>Your imported and manually logged positions.</p></div>
          <div className="toolbar-actions">
            <label className="search-box"><span className="sr-only">Search trades</span><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter trades..." /></label>
            <button className="secondary-button" disabled={!trades.length} onClick={onExport} type="button"><FileDown size={15} /> Export CSV</button>
            <button className="secondary-button" onClick={() => fileInput.current?.click()} type="button"><FileUp size={15} /> Import CSV</button>
            <input accept=".csv,text/csv" className="hidden" ref={fileInput} onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) onImport(file)
              event.currentTarget.value = ''
            }} type="file" />
          </div>
        </div>
        {visibleTrades.length ? <TradeTable trades={visibleTrades} onRemove={onRemove} /> : (
          <div className="journal-empty">
            <div className="empty-chart-icon"><FileUp size={21} /></div>
            <p className="font-medium text-white">{trades.length ? 'No matching trades' : 'Your journal is ready'}</p>
            <p className="mt-1 max-w-sm text-center text-sm leading-relaxed text-muted">{trades.length ? 'Try another symbol or side.' : 'Log your first trade or import your existing journal from a CSV file.'}</p>
            {!trades.length && <div className="mt-4 flex gap-2"><button className="secondary-button" onClick={() => setShowForm(true)} type="button"><Plus size={14} /> Log a trade</button><button className="secondary-button" onClick={() => fileInput.current?.click()} type="button"><FileUp size={14} /> Import CSV</button></div>}
          </div>
        )}
        <div className="csv-hint"><CircleHelp size={14} /><span>CSV columns: <code>date, symbol, side, entry, exit, size, pnl, risk, notes</code>. Your files never leave this device.</span></div>
      </section>
    </>
  )
}

function Calculators({ balance, rules }: { balance: number; rules: Rules }) {
  const [riskPercent, setRiskPercent] = useState('1')
  const [entry, setEntry] = useState('')
  const [stop, setStop] = useState('')
  const [target, setTarget] = useState('')
  const [side, setSide] = useState<TradeSide>('Long')
  const position = calculatePositionSize(balance, Number(riskPercent), Number(entry), Number(stop), 100, {
    lotStep: rules.lotStep,
    minLotSize: rules.minLotSize,
    maxLotSize: rules.maxLotSize,
  })
  const validPositionInputs =
    balance > 0 &&
    Number(riskPercent) > 0 &&
    Number(entry) > 0 &&
    Number(stop) > 0 &&
    Number(entry) !== Number(stop)
  const rr = calculateRiskReward(Number(entry), Number(stop), Number(target), side)

  return (
    <>
      <PageHeading eyebrow="TOOLS" title="Risk calculators" description="Size positions and plan trades before you enter the market." />
      <div className="calculator-grid">
        <section className="surface calculator-card">
          <div className="calculator-header"><div className="calculator-icon"><Gauge size={19} /></div><div><h2>XAUUSD position size</h2><p>Calculate lots from your account risk.</p></div></div>
          <div className="calculator-inputs">
            <Field label="Account equity"><div className="input-prefix"><span>$</span><input value={balance > 0 ? decimal.format(balance) : ''} readOnly placeholder="Configure your account" /></div></Field>
            <Field label="Risk per trade"><div className="input-suffix"><input aria-label="Risk percentage per trade" min="0.01" max="100" onChange={(event) => setRiskPercent(event.target.value)} step="0.1" type="number" value={riskPercent} /><span>%</span></div></Field>
            <Field label="Entry price"><input aria-label="Entry price" className="field-input" min="0" onChange={(event) => setEntry(event.target.value)} placeholder="e.g. 2,650.00" step="any" type="number" value={entry} /></Field>
            <Field label="Stop-loss price"><input aria-label="Stop-loss price" className="field-input" min="0" onChange={(event) => setStop(event.target.value)} placeholder="e.g. 2,645.00" step="any" type="number" value={stop} /></Field>
          </div>
          <div className="result-box">
            {position ? <>
              <div><span className="result-label">SUGGESTED POSITION SIZE</span><p className="result-value">{formatLotSize(position.lots, rules.lotStep)} <span>lots</span></p></div>
              <div className="result-breakdown"><span>Requested risk <strong>{money(position.riskAmount, true)}</strong></span><span>Actual risk <strong>{money(position.actualRisk, true)}</strong></span><span>Gold exposure <strong>{decimal.format(position.ounces)} oz</strong></span></div>
            </> : <p className="result-placeholder">{validPositionInputs ? 'Position is below the broker minimum or broker lot limits are invalid. Adjust risk, stop distance, or broker settings.' : 'Add your equity, entry, and stop to see a position size.'}</p>}
          </div>
          <p className="calculator-note"><CircleHelp size={14} /> Assumes 1 standard XAUUSD lot = 100 troy ounces. Confirm your broker’s contract specifications.</p>
        </section>

        <section className="surface calculator-card">
          <div className="calculator-header"><div className="calculator-icon purple"><ArrowUpRight size={19} /></div><div><h2>Risk-to-reward</h2><p>Check the potential payoff before you trade.</p></div></div>
          <div className="calculator-inputs">
            <Field label="Direction"><select className="field-input" onChange={(event) => setSide(event.target.value as TradeSide)} value={side}><option>Long</option><option>Short</option></select></Field>
            <Field label="Entry price"><input className="field-input" min="0" onChange={(event) => setEntry(event.target.value)} placeholder="0.00" step="any" type="number" value={entry} /></Field>
            <Field label="Stop-loss"><input className="field-input" min="0" onChange={(event) => setStop(event.target.value)} placeholder="0.00" step="any" type="number" value={stop} /></Field>
            <Field label="Take-profit"><input className="field-input" min="0" onChange={(event) => setTarget(event.target.value)} placeholder="0.00" step="any" type="number" value={target} /></Field>
          </div>
          <div className="result-box rr-result">
            {rr ? <>
              <div><span className="result-label">RISK / REWARD RATIO</span><p className="result-value">1 <span>:</span> {decimal.format(rr.ratio)}</p></div>
              <div className="rr-bars"><span><i className="rr-risk" />Risk <strong>{decimal.format(rr.risk)} pts</strong></span><span><i className="rr-reward" />Reward <strong>{decimal.format(rr.reward)} pts</strong></span></div>
            </> : <p className="result-placeholder">Enter a valid stop and target for your selected direction.</p>}
          </div>
          <p className="calculator-note"><CircleHelp size={14} /> Long: stop below entry, target above. Short: stop above entry, target below.</p>
        </section>
      </div>
      <section className="calculator-disclaimer"><ShieldCheck size={16} /><p><strong>Planning tools, not financial advice.</strong> Position sizes are estimates. Slippage, fees, and broker-specific contract sizes can change actual risk.</p></section>
    </>
  )
}

function AccountRules({ rules, onChange }: { rules: Rules; onChange: (rules: Rules) => void }) {
  const setNumber = (key: keyof Rules, value: string) => onChange({ ...rules, [key]: Number(value) || 0 })
  return (
    <>
      <PageHeading eyebrow="CONFIGURATION" title="Account rules" description="Set your firm's limits and keep every risk calculation in sync." />
      <div className="rules-layout">
        <div className="rules-main">
          <section className="surface rules-section">
            <div className="rules-section-heading"><div className="rules-icon"><WalletIcon /></div><div><h2>Account baseline</h2><p>Used to calculate your balance, equity, and progress.</p></div></div>
            <div className="rules-field-grid">
              <Field label="Starting balance"><div className="input-prefix"><span>$</span><input aria-label="Starting account balance" min="0" onChange={(event) => setNumber('initialBalance', event.target.value)} placeholder="50,000" step="any" type="number" value={rules.initialBalance || ''} /></div></Field>
              <Field label="Profit target"><div className="input-prefix"><span>$</span><input aria-label="Profit target" min="0" onChange={(event) => setNumber('profitTarget', event.target.value)} placeholder="3,000" step="any" type="number" value={rules.profitTarget || ''} /></div></Field>
            </div>
          </section>
          <section className="surface rules-section">
            <div className="rules-section-heading"><div className="rules-icon amber"><ShieldCheck size={18} /></div><div><h2>Drawdown limits</h2><p>Set your loss limits, trailing method, and optional profit-lock floor.</p></div></div>
            <div className="rules-field-grid">
              <Field label="Daily loss limit"><div className="input-prefix"><span>$</span><input aria-label="Daily loss limit" min="0" onChange={(event) => setNumber('dailyLossLimit', event.target.value)} placeholder="2,500" step="any" type="number" value={rules.dailyLossLimit || ''} /></div></Field>
              <Field label="Maximum drawdown"><div className="input-prefix"><span>$</span><input aria-label="Maximum drawdown limit" min="0" onChange={(event) => setNumber('maxDrawdown', event.target.value)} placeholder="5,000" step="any" type="number" value={rules.maxDrawdown || ''} /></div></Field>
              <Field label="Profit-lock floor (optional)"><div className="input-prefix"><span>$</span><input aria-label="Profit-lock floor" min="0" onChange={(event) => setNumber('profitLockFloor', event.target.value)} placeholder="Disabled" step="any" type="number" value={rules.profitLockFloor || ''} /></div></Field>
            </div>
            <Field label="Maximum drawdown type">
              <div className="drawdown-options">
                {([
                  ['static', 'Static', 'Floor stays fixed from starting balance.'],
                  ['trailing', 'Trailing', 'Floor follows the highest recorded balance.'],
                  ['eod', 'End of day', 'Floor moves with each day’s closing balance.'],
                ] as [DrawdownMode, string, string][]).map(([value, label, description]) => (
                  <button aria-pressed={rules.drawdownMode === value} className={`drawdown-option ${rules.drawdownMode === value ? 'drawdown-selected' : ''}`} key={value} onClick={() => onChange({ ...rules, drawdownMode: value })} type="button">
                    <span className="radio-dot" /><span><strong>{label}</strong><small>{description}</small></span>
                  </button>
                ))}
              </div>
            </Field>
          </section>
          <section className="surface rules-section">
            <div className="rules-section-heading"><div className="rules-icon"><Gauge size={18} /></div><div><h2>Broker lot limits</h2><p>Position sizes round down to the lot step and respect the configured minimum and maximum.</p></div></div>
            <div className="rules-field-grid">
              <Field label="Lot step"><input aria-label="Broker lot step" className="field-input" min="0.00000001" onChange={(event) => setNumber('lotStep', event.target.value)} placeholder="0.01" step="any" type="number" value={rules.lotStep || ''} /></Field>
              <Field label="Minimum lot size"><input aria-label="Minimum broker lot size" className="field-input" min="0.00000001" onChange={(event) => setNumber('minLotSize', event.target.value)} placeholder="0.01" step="any" type="number" value={rules.minLotSize || ''} /></Field>
              <Field label="Maximum lot size"><input aria-label="Maximum broker lot size" className="field-input" min="0.00000001" onChange={(event) => setNumber('maxLotSize', event.target.value)} placeholder="100" step="any" type="number" value={rules.maxLotSize || ''} /></Field>
            </div>
          </section>
          <section className="surface rules-section">
            <div className="rules-section-heading"><div className="rules-icon purple"><Target size={18} /></div><div><h2>Consistency rule</h2><p>Maximum allowed share of total profit from your best day.</p></div></div>
            <Field label="Best day maximum"><div className="input-suffix"><input aria-label="Best day consistency limit" max="100" min="1" onChange={(event) => onChange({ ...rules, consistencyLimit: (Number(event.target.value) || 0) / 100 })} placeholder="40" step="1" type="number" value={rules.consistencyLimit ? Math.round(rules.consistencyLimit * 100) : ''} /><span>% of total profit</span></div></Field>
          </section>
        </div>
        <aside className="rules-aside">
          <section className="surface rules-summary">
            <div className="summary-icon"><Check size={17} /></div>
            <h2>Your rules, your call</h2>
            <p>These limits are configurable estimates. Always verify the exact drawdown method, reset time, and firm-specific exceptions in your funding agreement.</p>
            <div className="summary-divider" />
            <h3>Configured limits</h3>
            <div className="summary-line"><span>Daily loss</span><strong>{rules.dailyLossLimit ? money(rules.dailyLossLimit) : 'Not set'}</strong></div>
            <div className="summary-line"><span>Maximum loss</span><strong>{rules.maxDrawdown ? money(rules.maxDrawdown) : 'Not set'}</strong></div>
            <div className="summary-line"><span>Profit-lock floor</span><strong>{rules.profitLockFloor ? money(rules.profitLockFloor) : 'Disabled'}</strong></div>
            <div className="summary-line"><span>Drawdown type</span><strong className="capitalize">{rules.drawdownMode}</strong></div>
            <div className="summary-line"><span>Profit target</span><strong>{rules.profitTarget ? money(rules.profitTarget) : 'Not set'}</strong></div>
            <div className="summary-line"><span>Broker lots</span><strong>{formatLotSize(rules.minLotSize, rules.lotStep)}–{formatLotSize(rules.maxLotSize, rules.lotStep)} / {formatLotSize(rules.lotStep, rules.lotStep)}</strong></div>
          </section>
          <section className="privacy-note"><ShieldCheck size={16} /><p><strong>Your data stays yours.</strong><br />Rules and trade history are stored only in your browser. Clearing browser data removes this workspace.</p></section>
        </aside>
      </div>
    </>
  )
}

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={`field ${wide ? 'field-wide' : ''}`}><span className="field-label">{label}</span>{children}</label>
}

function formatDate(value: string): string {
  const parsed = new Date(`${value}T12:00:00`)
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default App
