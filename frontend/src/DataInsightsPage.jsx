
import { useEffect, useState } from 'react'

const API_URL = 'http://127.0.0.1:8000/api/data-info'

function formatLabel(value) {
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function DataInsightsPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchDataInfo() {
      try {
        const response = await fetch(API_URL)

        if (!response.ok) {
          throw new Error(`API request failed: ${response.status}`)
        }

        const result = await response.json()

        if (result.status === 'error') {
          throw new Error(result.message || 'Unable to load dataset information.')
        }

        setData(result)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchDataInfo()
  }, [])

  const entries = data
    ? Object.entries(data).filter(([key]) => key !== 'status')
    : []

  return (
    <div className="data-insights-page">
      <div className="section-heading">
        <div>
          <h2>Dataset Intelligence</h2>
          <p>
            Overview of the datasets currently available to SupplyRisk.
          </p>
        </div>
        <span className="data-badge">DATA EXPLORER</span>
      </div>

      {loading && (
        <div className="coming-soon">
          <h2>Loading dataset information...</h2>
          <p>Connecting to the Python data layer.</p>
        </div>
      )}

      {error && (
        <div className="disclaimer">
          <strong>Unable to load dataset information</strong>
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && data && (
        <>
          <div className="model-grid">
            <div className="model-card">
              <div className="model-number">01</div>
              <h3>Weather Data</h3>
              <p>
                Historical temperature, humidity, precipitation and wind
                observations used in environmental risk analysis.
              </p>
              <span className="model-status">DATA SOURCE</span>
            </div>

            <div className="model-card">
              <div className="model-number">02</div>
              <h3>Market Price Data</h3>
              <p>
                Historical food-market prices used to estimate shipment
                values and financial exposure.
              </p>
              <span className="model-status">DATA SOURCE</span>
            </div>

            <div className="model-card">
              <div className="model-number">03</div>
              <h3>Simulation Results</h3>
              <p>
                Processed outputs from stochastic transportation,
                deterioration and financial risk models.
              </p>
              <span className="model-status">PROCESSED DATA</span>
            </div>
          </div>

          <div className="section-heading lower-heading">
            <div>
              <h2>Backend Dataset Information</h2>
              <p>Information returned by the SupplyRisk data API.</p>
            </div>
          </div>

          <div className="model-card">
            {entries.length === 0 ? (
              <p>No dataset information was returned by the API.</p>
            ) : (
              entries.map(([key, value]) => (
                <div
                  key={key}
                  style={{
                    padding: '15px 0',
                    borderBottom: '1px solid #E5E9EB',
                  }}
                >
                  <strong>{formatLabel(key)}</strong>

                  <div
                    style={{
                      marginTop: '7px',
                      color: '#64748B',
                      overflowWrap: 'anywhere',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {typeof value === 'object' && value !== null
                      ? JSON.stringify(value, null, 2)
                      : String(value ?? 'Not available')}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="disclaimer">
            <strong>Data interpretation</strong>
            <span>
              Dataset descriptions represent the information returned
              by the current backend. Historical observations and
              simulated estimates should not be interpreted as live
              agricultural shipment measurements.
            </span>
          </div>
        </>
      )}
    </div>
  )
}

export default DataInsightsPage
