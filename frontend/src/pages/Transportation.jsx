import { Clock, Timer, TriangleAlert, Gauge } from 'lucide-react'
import { ApiState, Card, Kpi, Notice, PageHeader, Rows } from '../components/ui'
import Chart, { COLORS, histogram, vline } from '../components/Chart'
import { fmt, useApi } from '../lib/api'

export default function Transportation() {
  const state = useApi('/api/transportation-data')

  return (
    <>
      <PageHeader
        title="Transportation Risk Analysis"
        subtitle="Delay and disruption risk from the stochastic transportation model (Poisson disruptions, exponential delays)."
      />
      <ApiState state={state}>
        {data => {
          const m = data.metrics
          const a = data.assumptions
          const counts = data.charts.disruption_counts
          const maxCount = Math.max(...counts)
          const freq = Array.from({ length: maxCount + 1 }, (_, k) => counts.filter(c => c === k).length)

          return (
            <div className="stack">
              <div className="grid g4">
                <Kpi label="Average travel time" value={fmt(m.average_travel_time)} unit="hours" note={`Base ${a.base_travel_time_hours} h`} icon={Clock} />
                <Kpi label="Average added delay" value={fmt(m.average_additional_delay)} unit="hours" note="Beyond base travel time" icon={Timer} />
                <Kpi label="Disruption probability" value={fmt(m.disruption_probability, 1)} unit="%" note="At least one disruption" icon={TriangleAlert} />
                <Kpi label="95th percentile time" value={fmt(m.percentile_95_travel_time)} unit="hours" note="Planning buffer" icon={Gauge} />
              </div>

              <div className="grid g-main">
                <Card title="Travel time distribution" subtitle={`${m.simulation_count.toLocaleString()} simulated shipments`}>
                  <Chart
                    data={[histogram(data.charts.travel_times, { color: COLORS.navy })]}
                    layout={{
                      xaxis: { title: { text: 'Travel time (hours)' } },
                      yaxis: { title: { text: 'Shipments' } },
                      shapes: [vline(m.percentile_95_travel_time, '', COLORS.red)],
                      annotations: [{ x: m.percentile_95_travel_time, y: 1, yref: 'paper', text: 'P95', showarrow: false, xanchor: 'left', font: { color: COLORS.red } }],
                    }}
                  />
                </Card>
                <Card title="Model assumptions" subtitle="Illustrative inputs, not calibrated to measured traffic">
                  <Rows
                    items={[
                      ['Base travel time', `${a.base_travel_time_hours} h`],
                      ['Disruption rate', `${a.disruption_rate_per_hour} per hour`],
                      ['Mean delay per disruption', `${a.mean_delay_per_disruption_hours} h`],
                      ['Disruption model', 'Poisson process'],
                      ['Delay model', 'Exponential'],
                    ]}
                  />
                </Card>
              </div>

              <Card title="Disruptions per shipment" subtitle="Number of simulated shipments by disruption count">
                <Chart
                  height={260}
                  data={[{ type: 'bar', x: freq.map((_, k) => k), y: freq, marker: { color: COLORS.teal }, hovertemplate: '%{x} disruptions<br>%{y} shipments<extra></extra>' }]}
                  layout={{ xaxis: { title: { text: 'Disruptions' }, dtick: 1 }, yaxis: { title: { text: 'Shipments' } } }}
                />
              </Card>

              <Notice tone="info" title="Interpretation">
                On average, shipments take {fmt(m.average_travel_time)} hours and {fmt(m.disruption_probability, 1)}% experience at least one disruption. A schedule buffer up to {fmt(m.percentile_95_travel_time)} hours covers 95% of simulated journeys. Results are model estimates, not live measurements.
              </Notice>
            </div>
          )
        }}
      </ApiState>
    </>
  )
}
