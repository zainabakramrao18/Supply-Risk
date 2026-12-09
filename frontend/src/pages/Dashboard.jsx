import { Clock, ShieldCheck, Banknote, TrendingDown, Route as RouteIcon, Wheat, Database } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ApiState, Card, Kpi, Notice, PageHeader, Rows } from '../components/ui'
import Chart, { COLORS, histogram, vline } from '../components/Chart'
import { fmt, percentile, pkr, useApi } from '../lib/api'

export default function Dashboard() {
  const state = useApi('/api/dashboard-data')
  const routes = useApi('/api/route-data')

  return (
    <>
      <PageHeader
        title="Executive Dashboard"
        subtitle="Portfolio-level view of transportation delay, product quality and financial risk from the stochastic simulation."
      />
      <ApiState state={state}>
        {data => {
          const m = data.metrics
          const losses = data.charts.financial_losses
          const p95 = percentile(data.charts.travel_times, 0.95)
          const routeRows = routes.data?.routes ?? []
          const routesReady = routeRows.filter(r => r.distance_km != null && r.base_travel_time_hours != null).length

          return (
            <div className="stack">
              <div className="grid g4">
                <Kpi label="Average travel time" value={fmt(m.average_travel_time)} unit="hours" note={`95th percentile ${fmt(p95)} h`} icon={Clock} />
                <Kpi label="Remaining quality" value={fmt(m.average_remaining_quality)} unit="%" note="Mean across simulated shipments" icon={ShieldCheck} />
                <Kpi label="95% Value at Risk" value={fmt(m.value_at_risk_95, 0)} unit="PKR" note="Loss exceeded in 5% of shipments" icon={Banknote} />
                <Kpi label="95% Expected Shortfall" value={fmt(m.expected_shortfall_95, 0)} unit="PKR" note="Average loss beyond VaR" icon={TrendingDown} />
              </div>

              <div className="grid g-main">
                <Card title="Loss distribution" subtitle={`${m.simulation_count.toLocaleString()} simulated shipments · estimated financial loss (PKR)`}>
                  <Chart
                    data={[histogram(losses, { color: COLORS.navy })]}
                    layout={{
                      xaxis: { title: { text: 'Estimated loss (PKR)' } },
                      yaxis: { title: { text: 'Shipments' } },
                      shapes: [vline(m.value_at_risk_95, '', COLORS.red)],
                      annotations: [{ x: m.value_at_risk_95, y: 1, yref: 'paper', text: '95% VaR', showarrow: false, xanchor: 'left', font: { color: COLORS.red } }],
                    }}
                  />
                </Card>
                <Card title="Simulation overview">
                  <Rows
                    items={[
                      ['Simulated shipments', m.simulation_count.toLocaleString()],
                      ['Mean travel time', `${fmt(m.average_travel_time)} h`],
                      ['Mean remaining quality', `${fmt(m.average_remaining_quality)} %`],
                      ['95% VaR', pkr(m.value_at_risk_95)],
                      ['95% Expected Shortfall', pkr(m.expected_shortfall_95)],
                    ]}
                  />
                  <div className="mt">
                    <Notice tone="info">
                      Financial figures come from the existing milk simulation (100 L, Lahore prices) and are simulated estimates, not live shipment measurements.
                    </Notice>
                  </div>
                </Card>
              </div>

              <div className="grid g2">
                <Card title="Travel time distribution" subtitle="Base 6 h plus Poisson disruptions with exponential delays">
                  <Chart
                    data={[histogram(data.charts.travel_times, { color: COLORS.teal })]}
                    layout={{ xaxis: { title: { text: 'Travel time (hours)' } }, yaxis: { title: { text: 'Shipments' } } }}
                  />
                </Card>
                <Card title="Remaining quality distribution" subtitle="Temperature-dependent exponential decay">
                  <Chart
                    data={[histogram(data.charts.quality_values, { color: COLORS.tealDark })]}
                    layout={{ xaxis: { title: { text: 'Remaining quality (%)' } }, yaxis: { title: { text: 'Shipments' } } }}
                  />
                </Card>
              </div>

              <div className="grid g3">
                <Card title="Route optimization" right={<RouteIcon size={18} color={COLORS.tealDark} />}>
                  <p className="kpi-note">
                    {routesReady} of {routeRows.length || 2} corridor routes have verified distance and travel time.
                  </p>
                  <div className="mt"><Link className="btn sm" to="/routes">Open route optimization</Link></div>
                </Card>
                <Card title="Commodity quality risk" right={<Wheat size={18} color={COLORS.tealDark} />}>
                  <p className="kpi-note">Screening score per commodity from weather exposure and sensitivity profile.</p>
                  <div className="mt"><Link className="btn sm" to="/quality">Assess quality risk</Link></div>
                </Card>
                <Card title="Data quality" right={<Database size={18} color={COLORS.tealDark} />}>
                  <p className="kpi-note">Completeness of each dataset, including route and vehicle tables awaiting verification.</p>
                  <div className="mt"><Link className="btn sm" to="/insights">View data insights</Link></div>
                </Card>
              </div>
            </div>
          )
        }}
      </ApiState>
    </>
  )
}
