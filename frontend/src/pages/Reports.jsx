import { useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { ApiState, Badge, Card, DataTable, Field, Kpi, Loading, Notice, PageHeader, Rows } from '../components/ui'
import Chart, { COLORS } from '../components/Chart'
import { CITY_OPTIONS, fmt, percentile, pkr, riskTone, useApi } from '../lib/api'
import { useQualityAll } from '../lib/quality'

function downloadCsv(filename, rows) {
  const header = Object.keys(rows[0])
  const lines = [header.join(',')].concat(
    rows.map(r => header.map(k => `"${String(r[k]).replaceAll('"', '""')}"`).join(',')),
  )
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export default function Reports() {
  const dashboard = useApi('/api/dashboard-data')
  const transport = useApi('/api/transportation-data')
  const summary = useApi('/api/dataset-summary')
  const commodityState = useApi('/api/commodities')
  const commodities = useMemo(() => commodityState.data?.commodities ?? [], [commodityState.data])

  const [city, setCity] = useState('multan')
  const [date, setDate] = useState('2025-06-15')
  const [hours, setHours] = useState(6)
  const quality = useQualityAll(commodities, city, date, hours)

  const exportQuality = () =>
    downloadCsv(
      `quality-risk-${city}-${date}.csv`,
      quality.rows.map(r => ({
        commodity: r.commodity, city: r.city, date: r.date, travel_hours: hours,
        temperature_exposure: r.exposure_scores.temperature_exposure,
        moisture_exposure: r.exposure_scores.moisture_exposure,
        handling_exposure: r.exposure_scores.handling_exposure,
        risk_score: r.quality_risk_assessment.risk_score,
        risk_level: r.quality_risk_assessment.risk_level,
      })),
    )

  const highRisk = quality.rows.filter(r => r.quality_risk_assessment.risk_level === 'High')

  return (
    <>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Printable summary of simulation results, commodity quality risk and data readiness."
        actions={<button className="btn" onClick={() => window.print()}><Printer size={15} /> Print / save PDF</button>}
      />
      <div className="stack">
        <ApiState state={dashboard}>
          {d => {
            const m = d.metrics
            const maxLoss = Math.max(...d.charts.financial_losses)
            return (
              <Card title="Simulation summary" subtitle={`${m.simulation_count.toLocaleString()} stochastic shipments (milk, 100 L)`}>
                <div className="grid g4">
                  <Kpi label="Mean travel time" value={fmt(m.average_travel_time)} unit="h" note={`P95 ${fmt(percentile(d.charts.travel_times, 0.95))} h`} />
                  <Kpi label="Remaining quality" value={fmt(m.average_remaining_quality)} unit="%" />
                  <Kpi label="95% VaR" value={fmt(m.value_at_risk_95, 0)} unit="PKR" />
                  <Kpi label="95% Expected Shortfall" value={fmt(m.expected_shortfall_95, 0)} unit="PKR" note={`Maximum loss ${pkr(maxLoss)}`} />
                </div>
                <ApiState state={transport}>
                  {t => (
                    <div className="mt">
                      <Rows items={[
                        ['Disruption probability', `${fmt(t.metrics.disruption_probability, 1)} %`],
                        ['Average added delay', `${fmt(t.metrics.average_additional_delay)} h`],
                        ['95th percentile travel time', `${fmt(t.metrics.percentile_95_travel_time)} h`],
                      ]} />
                    </div>
                  )}
                </ApiState>
              </Card>
            )
          }}
        </ApiState>

        <Card
          title="Commodity quality risk report"
          subtitle="All commodity profiles assessed under the same conditions"
          right={<button className="btn sm no-print" onClick={exportQuality} disabled={!quality.rows.length}><Download size={14} /> Export CSV</button>}
        >
          <div className="form-grid no-print">
            <Field label="Weather city">
              <select className="select" value={city} onChange={ev => setCity(ev.target.value)}>
                {CITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </Field>
            <Field label="Date">
              <input className="input" type="date" min="2023-01-01" max="2025-12-31" value={date} onChange={ev => ev.target.value && setDate(ev.target.value)} />
            </Field>
            <Field label="Travel time (h)">
              <input className="input" type="number" min="0.5" max="72" step="0.5" value={hours} onChange={ev => setHours(Math.min(72, Math.max(0.5, Number(ev.target.value) || 0.5)))} />
            </Field>
          </div>
          <div className="mt">
            {quality.loading && !quality.rows.length && <Loading>Assessing commodities…</Loading>}
            {quality.error && <Notice tone="error">{quality.error}</Notice>}
            {quality.rows.length > 0 && (
              <div className="stack">
                <Notice tone={highRisk.length ? 'warn' : 'ok'}>
                  {highRisk.length
                    ? `${highRisk.length} of ${quality.rows.length} commodities screen as high risk: ${highRisk.map(r => r.commodity).join(', ')}.`
                    : `None of the ${quality.rows.length} commodities screen as high risk under these conditions.`}
                </Notice>
                <Chart
                  height={Math.max(260, quality.rows.length * 28)}
                  data={[
                    { type: 'bar', orientation: 'h', name: 'Temperature', y: quality.rows.map(r => r.commodity), x: quality.rows.map(r => r.exposure_scores.temperature_exposure), marker: { color: COLORS.amber } },
                    { type: 'bar', orientation: 'h', name: 'Moisture', y: quality.rows.map(r => r.commodity), x: quality.rows.map(r => r.exposure_scores.moisture_exposure), marker: { color: COLORS.teal } },
                    { type: 'bar', orientation: 'h', name: 'Handling', y: quality.rows.map(r => r.commodity), x: quality.rows.map(r => r.exposure_scores.handling_exposure), marker: { color: COLORS.navy } },
                  ]}
                  layout={{ barmode: 'group', bargap: 0.25, showlegend: true, legend: { orientation: 'h', y: 1.06 }, margin: { l: 150, r: 16, t: 10, b: 46 }, xaxis: { range: [0, 100], title: { text: 'Exposure (%)' } } }}
                />
                <DataTable
                  columns={[
                    { key: 'c', label: 'Commodity', render: r => r.commodity },
                    { key: 's', label: 'Risk score', num: true, render: r => fmt(r.quality_risk_assessment.risk_score, 1) },
                    { key: 'l', label: 'Level', render: r => <Badge tone={riskTone(r.quality_risk_assessment.risk_level)}>{r.quality_risk_assessment.risk_level}</Badge> },
                    { key: 'p', label: 'Primary driver', render: r => {
                      const e = r.exposure_scores
                      return [['Temperature', e.temperature_exposure], ['Moisture', e.moisture_exposure], ['Handling', e.handling_exposure]].sort((a, b) => b[1] - a[1])[0][0]
                    } },
                  ]}
                  rows={[...quality.rows].sort((a, b) => b.quality_risk_assessment.risk_score - a.quality_risk_assessment.risk_score)}
                />
              </div>
            )}
          </div>
        </Card>

        <ApiState state={summary}>
          {d => (
            <Card title="Data readiness">
              <DataTable
                columns={[
                  { key: 'n', label: 'Dataset', render: x => x.name },
                  { key: 'r', label: 'Rows', num: true, render: x => (x.available ? x.rows.toLocaleString() : '—') },
                  { key: 'c', label: 'Completeness', num: true, render: x => (x.available ? `${fmt(x.completeness_percent, 1)} %` : '—') },
                  { key: 's', label: 'Status', render: x => !x.available ? <Badge tone="high">Missing</Badge> : x.completeness_percent >= 99.9 ? <Badge tone="low">Ready</Badge> : <Badge tone="mod">Awaiting verification</Badge> },
                ]}
                rows={d.datasets}
              />
            </Card>
          )}
        </ApiState>

        <Notice tone="info" title="Report basis">
          Simulation results are model estimates built on historical weather and prices and illustrative parameters. Quality-risk scores are screening indicators, not spoilage probabilities.
        </Notice>
      </div>
    </>
  )
}
