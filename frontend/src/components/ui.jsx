import { Info, TriangleAlert, CircleAlert, CircleCheck } from 'lucide-react'

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Card({ title, subtitle, right, children, pad = true, className = '' }) {
  return (
    <section className={`card ${pad ? 'card-pad' : ''} ${className}`}>
      {(title || right) && (
        <div className="card-head">
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

export function Kpi({ label, value, unit, note, icon: Icon }) {
  return (
    <div className="card kpi">
      <div className="kpi-top">
        <span>{label}</span>
        {Icon && (
          <span className="kpi-icon">
            <Icon size={16} />
          </span>
        )}
      </div>
      <div className="kpi-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {note && <div className="kpi-note">{note}</div>}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge ${tone}`}>{children}</span>
}

const noticeIcons = { info: Info, warn: TriangleAlert, error: CircleAlert, ok: CircleCheck }

export function Notice({ tone = 'info', title, children }) {
  const Icon = noticeIcons[tone]
  return (
    <div className={`notice ${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon size={16} />
      <div>
        {title && <strong>{title}</strong>}
        {children}
      </div>
    </div>
  )
}

export function Loading({ children = 'Loading…' }) {
  return (
    <div className="loading">
      <span className="spin" /> {children}
    </div>
  )
}

export function ApiState({ state, children }) {
  if (state.loading) return <Loading />
  if (state.error) {
    return (
      <Notice tone="error" title="Could not load data from the SupplyRisk API">
        {state.error}
      </Notice>
    )
  }
  return children(state.data)
}

export function Field({ label, hint, children }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  )
}

export function Slider({ label, value, unit, min, max, step, onChange }) {
  return (
    <div className="field">
      <div className="slider-row">
        <label>{label}</label>
        <strong>
          {value} {unit}
        </strong>
      </div>
      <input
        className="range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={event => onChange(Number(event.target.value))}
        aria-label={label}
      />
    </div>
  )
}

export function Meter({ value, tone }) {
  return (
    <div className={`meter ${tone || ''}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Rows({ items }) {
  return (
    <div className="rows">
      {items.map(([label, value]) => (
        <div className="row" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  )
}

export function Cell({ value, format }) {
  if (value === null || value === undefined || value === '') {
    return <span className="missing">Data required</span>
  }
  return format ? format(value) : value
}

export function DataTable({ columns, rows, empty = 'No records.' }) {
  if (!rows.length) return <p className="missing">{empty}</p>
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map(column => (
              <th key={column.key} className={column.num ? 'num' : ''}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id ?? index}>
              {columns.map(column => (
                <td key={column.key} className={column.num ? 'num' : ''}>
                  {column.render ? column.render(row) : <Cell value={row[column.key]} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
