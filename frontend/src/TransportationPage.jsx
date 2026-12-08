
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import Plot from 'react-plotly.js'

const API_URL = 'http://127.0.0.1:8000/api/transportation-data'

function formatNumber(value, decimals = 2) {
  if (value === undefined || value === null) return '—'
  return Number(value).toFixed(decimals)
}

export default function TransportationPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch(API_URL)
        if (!response.ok) throw new Error(`API error: ${response.status}`)

        const result = await response.json()
        if (result.status !== 'success') {
          throw new Error('Could not load transportation results.')
        }

        setData(result)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  if (loading) {
    return (
      <div className="coming-soon">
        <h2>Loading transportation results...</h2>
        <p>Connecting to the Python simulation model.</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="disclaimer">
        <strong>Transportation data unavailable</strong>
        <span>{error}. Check that FastAPI is running.</span>
      </div>
    )
  }

  const metrics = [
    {
      label: 'Average Travel Time',
      value: formatNumber(data.metrics.average_travel_time),
      unit: 'hours',
      note: 'Mean simulated journey duration',
    },
    {
      label: 'Average Additional Delay',
      value: formatNumber(data.metrics.average_additional_delay),
      unit: 'hours',
      note: 'Mean delay beyond the base journey',
    },
    {
      label: 'Disruption Probability',
      value: formatNumber(data.metrics.disruption_probability),
      unit: '%',
      note: 'Simulations with at least one disruption',
    },
    {
      label: '95th Percentile Travel Time',
      value: formatNumber(data.metrics.percentile_95_travel_time),
      unit: 'hours',
      note: '95% of simulated journeys finish within this time',
    },
  ]

  const chartLayout = {
    autosize: true,
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter, sans-serif', color: '#14283F' },
    margin: { l: 45, r: 20, t: 20, b: 45 },
    xaxis: { gridcolor: '#E9EEEE', zeroline: false },
    yaxis: { gridcolor: '#E9EEEE', zeroline: false },
  }

  return (
    <div>
      <div className="section-heading">
        <div>
          <h2>Transportation Risk Overview</h2>
          <p>Monte Carlo simulation of uncertain shipment delays</p>
        </div>
        <span className="data-badge">
          {data.metrics.simulation_count.toLocaleString()} SIMULATIONS
        </span>
      </div>

      <div className="metrics-grid">
        {metrics.map((metric, index) => (
          <motion.div
            className="metric-card"
            key={metric.label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.07 }}
          >
            <div className="metric-top">
              <span>{metric.label}</span>
            </div>
            <div className="metric-value">
              {metric.value}
              <small>{metric.unit}</small>
            </div>
            <p>{metric.note}</p>
          </motion.div>
        ))}
      </div>

      <div className="section-heading lower-heading">
        <div>
          <h2>Transportation Analytics</h2>
          <p>Distribution of simulated journey times and disruptions</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>Travel Time Distribution</h3>
          <p>Frequency of simulated shipment travel times.</p>
          <Plot
            data={[
              {
                x: data.charts.travel_times,
                type: 'histogram',
                nbinsx: 35,
                marker: { color: '#5B938B' },
                hovertemplate: 'Travel time: %{x:.2f} hours<br>Count: %{y}<extra></extra>',
              },
            ]}
            layout={{
              ...chartLayout,
              xaxis: { ...chartLayout.xaxis, title: 'Travel time (hours)' },
              yaxis: { ...chartLayout.yaxis, title: 'Number of simulations' },
            }}
            config={{ responsive: true, displayModeBar: false }}
            style={{ width: '100%', height: '300px' }}
          />
        </div>

        <div className="model-card">
          <h3>Disruption Count Distribution</h3>
          <p>Number of disruptions across simulated shipments.</p>
          <Plot
            data={[
              {
                x: data.charts.disruption_counts,
                type: 'histogram',
                xbins: { start: -0.5, end: 8.5, size: 1 },
                marker: { color: '#C6A15B' },
                hovertemplate: 'Disruptions: %{x}<br>Count: %{y}<extra></extra>',
              },
            ]}
            layout={{
              ...chartLayout,
              bargap: 0.15,
              xaxis: { ...chartLayout.xaxis, title: 'Number of disruptions', dtick: 1 },
              yaxis: { ...chartLayout.yaxis, title: 'Number of simulations' },
            }}
            config={{ responsive: true, displayModeBar: false }}
            style={{ width: '100%', height: '300px' }}
          />
        </div>
      </div>

      <div className="section-heading lower-heading">
        <div>
          <h2>Mathematical Model</h2>
          <p>Compound Poisson model for transportation uncertainty</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>1. Disruption Process</h3>
          <p>
            The number of disruptions during the base journey follows a
            Poisson distribution:
          </p>
          <div className="model-number">N(T₀) ~ Poisson(λT₀)</div>
        </div>

        <div className="model-card">
          <h3>2. Additional Delay</h3>
          <p>
            Each disruption introduces an independent exponentially
            distributed delay:
          </p>
          <div className="model-number">Dᵢ ~ Exponential(1.5 hours)</div>
        </div>

        <div className="model-card">
          <h3>3. Total Travel Time</h3>
          <p>
            Total journey time equals the base travel time plus all
            disruption delays:
          </p>
          <div className="model-number">T = T₀ + Σ Dᵢ</div>
        </div>
      </div>

      <div className="section-heading lower-heading">
        <div>
          <h2>Model Assumptions</h2>
          <p>Parameters currently used by the simulation</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>Base Travel Time</h3>
          <div className="metric-value">
            {data.assumptions.base_travel_time_hours}
            <small>hours</small>
          </div>
        </div>
        <div className="model-card">
          <h3>Disruption Rate (λ)</h3>
          <div className="metric-value">
            {data.assumptions.disruption_rate_per_hour}
            <small>/hour</small>
          </div>
        </div>
        <div className="model-card">
          <h3>Mean Delay per Disruption</h3>
          <div className="metric-value">
            {data.assumptions.mean_delay_per_disruption_hours}
            <small>hours</small>
          </div>
        </div>
      </div>

      <div className="disclaimer">
        <strong>Important model limitation</strong>
        <span>
          Results are based on 10,000 simulated journeys and illustrative
          assumptions. They are not measured traffic conditions or actual
          shipment records.
        </span>
      </div>
    </div>
  )
}
