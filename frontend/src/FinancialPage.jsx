
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import Plot from 'react-plotly.js'

const API_URL = '/api/dashboard-data'

function formatNumber(value, decimals = 2) {
  if (value === undefined || value === null) return 'â€”'

  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export default function FinancialPage() {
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
          throw new Error('Could not load financial risk results.')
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
        <h2>Loading financial risk results...</h2>
        <p>Connecting to the Python financial risk model.</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="disclaimer">
        <strong>Financial data unavailable</strong>
        <span>{error}. Check that FastAPI is running.</span>
      </div>
    )
  }

  const losses = data.charts.financial_losses
  const sortedLosses = [...losses].sort((a, b) => a - b)
  const averageLoss =
    losses.reduce((sum, value) => sum + value, 0) / losses.length

  const var95 = data.metrics.value_at_risk_95
  const es95 = data.metrics.expected_shortfall_95
  const maxLoss = Math.max(...losses)

  const metrics = [
    {
      label: 'Average Estimated Loss',
      value: formatNumber(averageLoss, 0),
      unit: 'PKR',
      note: 'Mean loss across simulated shipments',
    },
    {
      label: '95% Value at Risk',
      value: formatNumber(var95, 0),
      unit: 'PKR',
      note: '95th percentile of simulated losses',
    },
    {
      label: '95% Expected Shortfall',
      value: formatNumber(es95, 0),
      unit: 'PKR',
      note: 'Average loss in the worst 5% of scenarios',
    },
    {
      label: 'Maximum Estimated Loss',
      value: formatNumber(maxLoss, 0),
      unit: 'PKR',
      note: 'Largest simulated loss',
    },
  ]

  const chartLayout = {
    autosize: true,
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter, sans-serif', color: '#14283F' },
    margin: { l: 60, r: 20, t: 25, b: 50 },
    xaxis: { gridcolor: '#E9EEEE', zeroline: false },
    yaxis: { gridcolor: '#E9EEEE', zeroline: false },
  }

  return (
    <div>
      <div className="section-heading">
        <div>
          <h2>Financial Risk Overview</h2>
          <p>
            Estimated monetary exposure from quality deterioration in
            simulated milk shipments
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
          <h2>Financial Loss Analytics</h2>
          <p>Distribution and severity of estimated shipment losses</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>Estimated Loss Distribution</h3>
          <p>Frequency of simulated monetary losses.</p>
          <Plot
            data={[
              {
                x: losses,
                type: 'histogram',
                nbinsx: 35,
                marker: { color: '#5B938B' },
                hovertemplate:
                  'Estimated loss: PKR %{x:,.0f}<br>Count: %{y}<extra></extra>',
              },
              {
                x: [var95, var95],
                y: [0, Math.max(1, losses.length * 0.25)],
                type: 'scatter',
                mode: 'lines',
                name: '95% VaR',
                line: { color: '#C6A15B', width: 2, dash: 'dash' },
              },
            ]}
            layout={{
              ...chartLayout,
              xaxis: { ...chartLayout.xaxis, title: 'Estimated loss (PKR)' },
              yaxis: { ...chartLayout.yaxis, title: 'Number of simulations' },
              showlegend: true,
              legend: { orientation: 'h', y: 1.12 },
            }}
            config={{ responsive: true, displayModeBar: false }}
            style={{ width: '100%', height: '320px' }}
          />
        </div>

        <div className="model-card">
          <h3>Loss Severity Profile</h3>
          <p>Sorted simulated losses with the 95% VaR threshold.</p>
          <Plot
            data={[
              {
                x: sortedLosses.map((_, index) => index + 1),
                y: sortedLosses,
                type: 'scatter',
                mode: 'lines',
                name: 'Simulated loss',
                line: { color: '#5B938B', width: 2 },
              },
              {
                x: [1, sortedLosses.length],
                y: [var95, var95],
                type: 'scatter',
                mode: 'lines',
                name: '95% VaR',
                line: { color: '#C6A15B', width: 2, dash: 'dash' },
              },
            ]}
            layout={{
              ...chartLayout,
              xaxis: { ...chartLayout.xaxis, title: 'Scenario rank' },
              yaxis: { ...chartLayout.yaxis, title: 'Estimated loss (PKR)' },
              showlegend: true,
              legend: { orientation: 'h', y: 1.12 },
            }}
            config={{ responsive: true, displayModeBar: false }}
            style={{ width: '100%', height: '320px' }}
          />
        </div>
      </div>

      <div className="section-heading lower-heading">
        <div>
          <h2>Risk Measures</h2>
          <p>Understanding the financial risk indicators</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>Value at Risk (VaR)</h3>
          <p>
            The 95% VaR estimates a loss threshold that is not exceeded
            in approximately 95% of simulated scenarios.
          </p>
          <div className="model-number">
            VaRâ‚€.â‚‰â‚… = Quantileâ‚€.â‚‰â‚…(L)
          </div>
          <div className="metric-value">
            PKR {formatNumber(var95, 0)}
          </div>
        </div>

        <div className="model-card">
          <h3>Expected Shortfall (ES)</h3>
          <p>
            Expected Shortfall estimates the average loss in scenarios
            at or beyond the 95% VaR threshold.
          </p>
          <div className="model-number">
            ESâ‚€.â‚‰â‚… = E[L | L â‰¥ VaRâ‚€.â‚‰â‚…]
          </div>
          <div className="metric-value">
            PKR {formatNumber(es95, 0)}
          </div>
        </div>
      </div>

      <div className="section-heading lower-heading">
        <div>
          <h2>Model Interpretation</h2>
          <p>How the financial loss estimate is constructed</p>
        </div>
      </div>

      <div className="model-grid">
        <div className="model-card">
          <h3>1. Baseline Shipment Value</h3>
          <p>Quantity multiplied by the sampled historical market price.</p>
          <div className="model-number">Vâ‚€ = Quantity Ã— Price</div>
        </div>

        <div className="model-card">
          <h3>2. Estimated Financial Loss</h3>
          <p>Quality loss is converted into a proportional value-loss proxy.</p>
          <div className="model-number">
            L = Vâ‚€ Ã— Quality Loss / 100
          </div>
        </div>

        <div className="model-card">
          <h3>3. Remaining Shipment Value</h3>
          <p>Estimated loss is subtracted from baseline shipment value.</p>
          <div className="model-number">Váµ£ = Vâ‚€ âˆ’ L</div>
        </div>
      </div>

      <div className="disclaimer">
        <strong>Important financial model limitation</strong>
        <span>
          These are estimated losses, not observed financial losses.
          The model assumes a linear relationship between quality loss
          and monetary value loss. It uses historical retail milk prices
          rather than wholesale transaction prices, and the sampled prices
          are not date-matched to individual simulated shipments.
        </span>
      </div>
    </div>
  )
}

