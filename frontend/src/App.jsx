
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import RiskCharts from './RiskCharts'
import TransportationPage from './TransportationPage'
import QualityPage from './QualityPage'
import FinancialPage from './FinancialPage'
import SimulationPage from './SimulationPage'
import DataInsightsPage from './DataInsightsPage'
import ShipmentManagementPage from './ShipmentManagementPage'
import './App.css'

const API_URL = '/api/dashboard-data'

const navigation = [
  { name: 'Dashboard', icon: 'â–¦' },
  { name: 'Transportation Risk', icon: 'â†—' },
  { name: 'Quality Risk', icon: 'â—ˆ' },
  { name: 'Financial Risk', icon: 'à§³' },
  { name: 'Simulation Lab', icon: 'âŒ˜' },
  { name: 'Data Insights', icon: 'â–¤' },
  { name: 'Shipment Management', icon: 'ðŸšš' },
]

function formatNumber(value, decimals = 2) {
  if (value === undefined || value === null) return 'â€”'

  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [dashboardData, setDashboardData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(API_URL)

        if (!response.ok) {
          throw new Error(`API request failed: ${response.status}`)
        }

        const result = await response.json()

        if (result.status !== 'success') {
          throw new Error('Unable to load simulation results.')
        }

        setDashboardData(result)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchDashboardData()
  }, [])

  const metrics = dashboardData
    ? [
        {
          label: 'Average Travel Time',
          value: formatNumber(dashboardData.metrics.average_travel_time),
          unit: 'hours',
          note: 'Across simulated shipments',
          icon: 'â†—',
        },
        {
          label: 'Remaining Quality',
          value: formatNumber(dashboardData.metrics.average_remaining_quality),
          unit: '%',
          note: 'Average quality retention',
          icon: 'â—ˆ',
        },
        {
          label: '95% Value at Risk',
          value: formatNumber(dashboardData.metrics.value_at_risk_95, 0),
          unit: 'PKR',
          note: 'Estimated shipment loss',
          icon: 'à§³',
        },
        {
          label: 'Expected Shortfall',
          value: formatNumber(dashboardData.metrics.expected_shortfall_95, 0),
          unit: 'PKR',
          note: 'Average loss beyond 95% VaR',
          icon: 'âŒ',
        },
      ]
    : []

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>
          <div>
            <h2>SupplyRisk</h2>
            <span>RISK INTELLIGENCE</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? 'active' : ''
              }`}
              onClick={() => setActivePage(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="status-dot"></div>
          <div>
            <strong>System Status</strong>
            <span>{error ? 'Connection error' : 'Local prototype'}</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">WORKSPACE /</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-right">
            <span className="prototype-tag">PROTOTYPE</span>
            <div className="profile">SR</div>
          </div>
        </header>

        <section className="page-content">
          <motion.div
            className="welcome-section"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div>
              <span className="eyebrow">SUPPLY CHAIN INTELLIGENCE</span>
              <h1>{activePage}</h1>
              <p>
                Stochastic risk analysis for agricultural supply chains.
              </p>
            </div>

            <div className="route-card">
              <span>SHIPMENT ROUTE</span>
              <strong>Multan <span>â†’</span> Lahore</strong>
              <small>Pakistan Â· Agricultural transportation</small>
            </div>
          </motion.div>

          {activePage === 'Dashboard' ? (
            <>
              {loading && (
                <div className="coming-soon">
                  <h2>Loading simulation results...</h2>
                  <p>Connecting to the SupplyRisk Python backend.</p>
                </div>
              )}

              {error && (
                <div className="disclaimer">
                  <strong>Backend connection error</strong>
                  <span>
                    {error}. Check that FastAPI is running on port 8000.
                  </span>
                </div>
              )}

              {!loading && !error && dashboardData && (
                <>
                  <div className="section-heading">
                    <div>
                      <h2>Risk Overview</h2>
                      <p>Results from your Python simulation model</p>
                    </div>
                    <span className="data-badge">
                      {dashboardData.metrics.simulation_count.toLocaleString()}
                      {' '}SIMULATIONS
                    </span>
                  </div>

                  <div className="metrics-grid">
                    {metrics.map((metric, index) => (
                      <motion.div
                        className="metric-card"
                        key={metric.label}
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: index * 0.08 }}
                      >
                        <div className="metric-top">
                          <span>{metric.label}</span>
                          <div className="metric-icon">{metric.icon}</div>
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
                      <h2>Model Overview</h2>
                      <p>Core mathematical components of SupplyRisk</p>
                    </div>
                  </div>

                  <div className="model-grid">
                    <div className="model-card">
                      <div className="model-number">01</div>
                      <h3>Transportation Model</h3>
                      <p>
                        Poisson disruptions and exponential delay
                        distributions estimate uncertain shipment travel time.
                      </p>
                      <span className="model-status">MODEL IMPLEMENTED</span>
                    </div>

                    <div className="model-card">
                      <div className="model-number">02</div>
                      <h3>Quality Deterioration</h3>
                      <p>
                        Temperature-dependent exponential decay estimates
                        remaining product quality.
                      </p>
                      <span className="model-status">MODEL IMPLEMENTED</span>
                    </div>

                    <div className="model-card">
                      <div className="model-number">03</div>
                      <h3>Financial Risk</h3>
                      <p>
                        Value at Risk and Expected Shortfall estimate
                        potential financial losses.
                      </p>
                      <span className="model-status">MODEL IMPLEMENTED</span>
                    </div>
                  </div>

                  <div className="section-heading lower-heading">
                    <div>
                      <h2>Risk Analytics</h2>
                      <p>Visual analysis of simulated shipment risks</p>
                    </div>
                  </div>

                  <RiskCharts
                    travelTimes={dashboardData.charts.travel_times}
                    qualityValues={dashboardData.charts.quality_values}
                    financialLosses={dashboardData.charts.financial_losses}
                  />

                  <div className="disclaimer">
                    <strong>Model note</strong>
                    <span>
                      These are simulated estimates based on historical
                      datasets and illustrative model assumptions, not live
                      shipment measurements.
                    </span>
                  </div>
                </>
              )}
            </>
          ) : activePage === 'Transportation Risk' ? (
            <TransportationPage />
          ) : activePage === 'Quality Risk' ? (
            <QualityPage />
          ) : activePage === 'Financial Risk' ? (
            <FinancialPage />
          ) : activePage === 'Simulation Lab' ? (
            <SimulationPage />
          ) : activePage === 'Data Insights' ? (
            <DataInsightsPage />
          ) : activePage === 'Shipment Management' ? (
            <ShipmentManagementPage />
          ) : null}
        </section>
      </main>
    </div>
  )
}

export default App

