
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import Plot from 'react-plotly.js'

const API_URL = 'http://127.0.0.1:8000/api/dashboard-data'

function formatNumber(value, decimals = 2) {
  if (value === undefined || value === null) return '—'
  return Number(value).toFixed(decimals)
}

export default function QualityPage() {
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
          throw new Error('Could not load quality results.')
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
        <h2>Loading quality results...</h2>
        <p>Connecting to the Python simulation model.</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="disclaimer">
        <strong>Quality data unavailable</strong>
        <span>{error}. Check that FastAPI is running.</span>
      </div>
    )
  }

  const quality = data.charts.quality_values
  const averageQuality =
    quality.reduce((sum, value) => sum + value, 0) / quality.length
  const averageLoss = 100 - averageQuality

  const metrics = [
    {
      label: 'Average Remaining Quality',
      value: formatNumber(averageQuality),
      unit: '%',
      note: 'Mean simulated quality retention',
    },
    {
      label: 'Average Quality Loss',
      value: formatNumber(averageLoss),
      unit: '%',
      note: 'Average reduction from initial quality',
    },
    {
      label: 'Highest Quality Retention',
      value: formatNumber(Math.max(...quality)),
      unit: '%',
      note: 'Best simulated outcome',
    },
    {
      label: 'Lowest Quality Retention',
      value: formatNumber(Math.min(...quality)),
      unit: '%',
      note: 'Worst simulated outcome',
    },
  ]

  const chartLayout = {
    autosize: true,
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter, sans-serif', color: '#14283F' },
    margin: { l: 48, r: 20, t: 20, b: 45 },
    xaxis: { gridcolor: '#E9EEEE', zeroline: false },
    yaxis: { gridcolor: '#E9EEEE', zeroline: false },
  }

  return (
    <div>
      <div className="section-heading">
        <div>
          <h2>Quality Risk Overview</h2>
          <p>
            Temperature-dependent product deterioration across simulated
            shipments
          </p>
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
          <h2>Quality Analytics</h2>
          <p>Distribution of quality retention and deterioration</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>Remaining Quality Distribution</h3>
          <p>Frequency of simulated quality retention outcomes.</p>
          <Plot
            data={[
              {
                x: quality,
                type: 'histogram',
                nbinsx: 35,
                marker: { color: '#5B938B' },
                hovertemplate:
                  'Remaining quality: %{x:.2f}%<br>Count: %{y}<extra></extra>',
              },
            ]}
            layout={{
              ...chartLayout,
              xaxis: {
                ...chartLayout.xaxis,
                title: 'Remaining quality (%)',
              },
              yaxis: {
                ...chartLayout.yaxis,
                title: 'Number of simulations',
              },
            }}
            config={{ responsive: true, displayModeBar: false }}
            style={{ width: '100%', height: '300px' }}
          />
        </div>

        <div className="model-card">
          <h3>Quality Loss Distribution</h3>
          <p>Frequency of simulated quality deterioration.</p>
          <Plot
            data={[
              {
                x: quality.map((value) => 100 - value),
                type: 'histogram',
                nbinsx: 35,
                marker: { color: '#C6A15B' },
                hovertemplate:
                  'Quality loss: %{x:.2f}%<br>Count: %{y}<extra></extra>',
              },
            ]}
            layout={{
              ...chartLayout,
              xaxis: {
                ...chartLayout.xaxis,
                title: 'Quality loss (%)',
              },
              yaxis: {
                ...chartLayout.yaxis,
                title: 'Number of simulations',
              },
            }}
            config={{ responsive: true, displayModeBar: false }}
            style={{ width: '100%', height: '300px' }}
          />
        </div>
      </div>

      <div className="section-heading lower-heading">
        <div>
          <h2>Mathematical Model</h2>
          <p>Temperature-dependent exponential deterioration</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>1. Quality Retention</h3>
          <p>
            Product quality decreases exponentially according to its
            cumulative deterioration rate.
          </p>
          <div className="model-number">Q(t) = Q₀ exp(−∫ k(Tₛ) ds)</div>
        </div>

        <div className="model-card">
          <h3>2. Temperature Effect</h3>
          <p>
            The deterioration rate changes with temperature through the
            Q10 relationship.
          </p>
          <div className="model-number">k(T) = k₀ Q10^((T − Tref)/10)</div>
        </div>

        <div className="model-card">
          <h3>3. Quality Loss</h3>
          <p>
            The quality loss is calculated relative to the initial
            quality index.
          </p>
          <div className="model-number">Loss = 100 − Q(t)</div>
        </div>
      </div>

      <div className="section-heading lower-heading">
        <div>
          <h2>Model Assumptions</h2>
          <p>Illustrative parameters used in the deterioration model</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>Base Deterioration Rate</h3>
          <div className="metric-value">
            0.015
            <small>/hour</small>
          </div>
        </div>

        <div className="model-card">
          <h3>Reference Temperature</h3>
          <div className="metric-value">
            20
            <small>°C</small>
          </div>
        </div>

        <div className="model-card">
          <h3>Q10 Temperature Factor</h3>
          <div className="metric-value">
            2.0
            <small>×</small>
          </div>
        </div>
      </div>

      <div className="disclaimer">
        <strong>Important model limitation</strong>
        <span>
          Quality retention is a mathematical index, not a direct
          measurement of physical mass loss or food safety. Parameters
          are illustrative and have not been calibrated to laboratory
          measurements for milk.
        </span>
      </div>
    </div>
  )
}
