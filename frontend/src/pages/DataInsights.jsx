import { useMemo, useState } from 'react'
import { Database, Rows3, CircleCheck, TriangleAlert } from 'lucide-react'
import { ApiState, Badge, Card, DataTable, Field, Kpi, Notice, PageHeader } from '../components/ui'
import Chart, { COLORS } from '../components/Chart'
import { fmt, useApi } from '../lib/api'

const PALETTE = [COLORS.navy, COLORS.teal, COLORS.amber, COLORS.red, '#7a8cc2', COLORS.green]

export default function DataInsights() {
  const summary = useApi('/api/dataset-summary')
  const prices = useApi('/api/prices')
  const commodities = useApi('/api/commodities')
  const [metric, setMetric] = useState('temperature')

  const categories = useMemo(() => {
    const counts = {}
    ;(commodities.data?.commodities ?? []).forEach(c => { counts[c.category] = (counts[c.category] || 0) + 1 })
    return counts
  }, [commodities.data])

  return (
    <>
      <PageHeader
        title="Data Insights"
        subtitle="Coverage, completeness and trends across every dataset that feeds the SupplyRisk models."
      />
      <div className="stack">
        <ApiState state={summary}>
          {data => {
            const sets = data.datasets.filter(d => d.available)
            const totalRows = sets.reduce((a, d) => a + d.rows, 0)
            const incomplete = sets.filter(d => d.completeness_percent < 100)
            const cities = [...new Set(data.weather_monthly.map(r => r.city))]
            const metricLabel = { temperature: 'Temperature (°C)', humidity: 'Relative humidity (%)', precipitation: 'Precipitation (mm per month)' }[metric]

            return (
              <>
                <div className="grid g4">
                  <Kpi label="Datasets" value={sets.length} note={`${data.datasets.length - sets.length} unavailable`} icon={Database} />
                  <Kpi label="Total records" value={totalRows.toLocaleString()} note="Across all datasets" icon={Rows3} />
                  <Kpi label="Complete datasets" value={sets.length - incomplete.length} note="100% populated" icon={CircleCheck} />
                  <Kpi label="Need verification" value={incomplete.length} note="Contain empty values" icon={TriangleAlert} />
                </div>

                <div className="grid g-main">
                  <Card title="Data completeness" subtitle="Share of populated cells per dataset">
                    <Chart
                      height={Math.max(280, sets.length * 36)}
                      data={[{
                        type: 'bar', orientation: 'h',
                        y: sets.map(d => d.name), x: sets.map(d => d.completeness_percent),
                        marker: { color: sets.map(d => (d.completeness_percent >= 99.9 ? COLORS.teal : COLORS.amber)) },
                        hovertemplate: '%{y}: %{x:.1f}%<extra></extra>',
                      }]}
                      layout={{ margin: { l: 190, r: 16, t: 6, b: 46 }, xaxis: { range: [0, 100], title: { text: 'Complete (%)' } }, yaxis: { autorange: 'reversed' } }}
                    />
                  </Card>
                  <Card title="Commodity coverage" subtitle="Profiles by category">
                    <Chart
                      height={280}
                      data={[{ type: 'pie', hole: 0.55, labels: Object.keys(categories), values: Object.values(categories), marker: { colors: PALETTE }, textinfo: 'value' }]}
                      layout={{ showlegend: true, legend: { orientation: 'h', y: -0.1 }, margin: { l: 8, r: 8, t: 8, b: 8 } }}
                    />
                  </Card>
                </div>

                <Card title="Dataset catalogue">
                  <DataTable
                    columns={[
                      { key: 'name', label: 'Dataset', render: d => d.name },
                      { key: 'rows', label: 'Rows', num: true, render: d => d.rows.toLocaleString() },
                      { key: 'cols', label: 'Columns', num: true, render: d => d.columns },
                      { key: 'comp', label: 'Completeness', num: true, render: d => `${fmt(d.completeness_percent, 1)} %` },
                      {
                        key: 'status', label: 'Status',
                        render: d => d.completeness_percent >= 99.9
                          ? <Badge tone="low">Complete</Badge>
                          : <Badge tone="mod">{d.column_detail.filter(c => c.missing > 0).length} column(s) incomplete</Badge>,
                      },
                    ]}
                    rows={sets}
                  />
                </Card>

                {incomplete.length > 0 && (
                  <Notice tone="warn" title="Data quality warning">
                    {incomplete.map(d => d.name).join(', ')} contain empty values. Route Optimization shows “Data required” until distance, travel time, freight rates and packaging costs are verified.
                  </Notice>
                )}

                <Card
                  title="Weather trend"
                  subtitle={`Monthly values · ${data.weather_range.start.slice(0, 10)} to ${data.weather_range.end.slice(0, 10)}`}
                  right={
                    <Field label="Variable">
                      <select className="select" value={metric} onChange={ev => setMetric(ev.target.value)}>
                        <option value="temperature">Temperature</option>
                        <option value="humidity">Humidity</option>
                        <option value="precipitation">Precipitation</option>
                      </select>
                    </Field>
                  }
                >
                  <Chart
                    data={cities.map((city, i) => {
                      const rows = data.weather_monthly.filter(r => r.city.toLowerCase() === city.toLowerCase())
                      return { type: 'scatter', mode: 'lines', name: city, x: rows.map(r => r.month), y: rows.map(r => r[metric]), line: { color: PALETTE[i], width: 2.2 } }
                    })}
                    layout={{ showlegend: true, legend: { orientation: 'h', y: 1.12 }, yaxis: { title: { text: metricLabel } } }}
                  />
                </Card>
              </>
            )
          }}
        </ApiState>

        <ApiState state={prices}>
          {data => {
            const combos = data.summary
            return (
              <>
                <Card title="Commodity price trends" subtitle="Monthly average market price (historical, WFP-derived dataset)">
                  <Chart
                    data={combos.map((c, i) => {
                      const rows = data.series.filter(r => r.commodity === c.commodity && r.market === c.market)
                      return { type: 'scatter', mode: 'lines', name: `${c.commodity} · ${c.market} (${c.unit})`, x: rows.map(r => r.month), y: rows.map(r => r.average_price), line: { color: PALETTE[i % PALETTE.length], width: 2 } }
                    })}
                    layout={{ showlegend: true, legend: { orientation: 'h', y: 1.2 }, yaxis: { title: { text: 'PKR per unit' }, type: 'log' } }}
                    height={340}
                  />
                </Card>
                <Card title="Commodity price comparison">
                  <DataTable
                    columns={[
                      { key: 'commodity', label: 'Commodity', render: c => c.commodity },
                      { key: 'market', label: 'Market', render: c => c.market },
                      { key: 'unit', label: 'Unit', render: c => c.unit },
                      { key: 'mean', label: 'Mean price (PKR)', num: true, render: c => fmt(c.mean_price) },
                      { key: 'min', label: 'Min', num: true, render: c => fmt(c.min_price) },
                      { key: 'max', label: 'Max', num: true, render: c => fmt(c.max_price) },
                      { key: 'months', label: 'Months', num: true, render: c => c.months },
                      { key: 'range', label: 'Coverage', render: c => `${c.first_month} → ${c.last_month}` },
                    ]}
                    rows={combos}
                  />
                </Card>
              </>
            )
          }}
        </ApiState>
      </div>
    </>
  )
}
