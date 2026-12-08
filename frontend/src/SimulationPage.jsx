
import { useEffect, useState } from 'react'
import './SimulationPage.css'

const API_BASE = 'http://127.0.0.1:8000/api'
const MEAN_DELAY = 1.5

function getDefaultUnit(commodity) {
  if (commodity === 'Eggs') return 'Dozen'
  if (commodity === 'Milk' || commodity === 'Oil (cooking)') return 'L'
  return 'KG'
}

function gammaCDF(x, shape, scale) {
  if (x <= 0) return 0

  const z = x / scale
  let term = 1
  let sum = 1

  for (let k = 1; k < shape; k++) {
    term *= z / k
    sum += term
  }

  return Math.max(0, Math.min(1, 1 - Math.exp(-z) * sum))
}

function delayCDF(x, meanEvents, scale) {
  if (x < 0) return 0

  let probability = Math.exp(-meanEvents)
  let total = probability

  for (let n = 1; n <= 100; n++) {
    probability *= meanEvents / n
    total += probability * gammaCDF(x, n, scale)
  }

  return Math.min(1, total)
}

function getDelayPercentile(meanEvents, scale, percentile = 0.95) {
  const probabilityOfZero = Math.exp(-meanEvents)

  if (probabilityOfZero >= percentile) return 0

  const meanDelay = meanEvents * scale
  const standardDeviation = Math.sqrt(2 * meanEvents * scale ** 2)

  let low = 0
  let high = meanDelay + 10 * standardDeviation + 10

  for (let i = 0; i < 80; i++) {
    const middle = (low + high) / 2

    if (delayCDF(middle, meanEvents, scale) < percentile) {
      low = middle
    } else {
      high = middle
    }
  }

  return (low + high) / 2
}

function calculateSimulation(temperature, travelTime, disruptionRate) {
  const expectedDisruptions = disruptionRate * travelTime
  const disruptionProbability = 1 - Math.exp(-expectedDisruptions)

  const expectedDelay = expectedDisruptions * MEAN_DELAY
  const expectedTravelTime = travelTime + expectedDelay

  const percentileDelay = getDelayPercentile(
    expectedDisruptions,
    MEAN_DELAY
  )

  return {
    expectedDisruptions,
    disruptionProbability,
    expectedDelay,
    expectedTravelTime,
    percentileTravelTime: travelTime + percentileDelay,
    temperature,
  }
}

export default function SimulationPage() {
  const [commodities, setCommodities] = useState([])
  const [selectedCommodity, setSelectedCommodity] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Shipment simulation inputs
  const [quantity, setQuantity] = useState(100)
  const [unit, setUnit] = useState('KG')
  const [temperature, setTemperature] = useState(25)
  const [travelTime, setTravelTime] = useState(6)
  const [disruptionRate, setDisruptionRate] = useState(0.08)

  // Historical weather inputs and results
  const [weatherCity, setWeatherCity] = useState('multan')
  const [weatherDate, setWeatherDate] = useState('2025-06-15')
  const [weatherSummary, setWeatherSummary] = useState(null)
  const [hourlyWeather, setHourlyWeather] = useState([])
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherError, setWeatherError] = useState('')
  const [weatherMessage, setWeatherMessage] = useState('')

  // Track which weather selection was successfully loaded.
  const [loadedWeatherCity, setLoadedWeatherCity] = useState('')
  const [loadedWeatherDate, setLoadedWeatherDate] = useState('')

  // Quality-risk assessment
  const [qualityRisk, setQualityRisk] = useState(null)
  const [qualityLoading, setQualityLoading] = useState(false)
  const [qualityError, setQualityError] = useState('')

  useEffect(() => {
    fetch(`${API_BASE}/commodities`)
      .then(response => {
        if (!response.ok) {
          throw new Error('Failed to load commodities')
        }
        return response.json()
      })
      .then(data => {
        const items = data.commodities || []
        setCommodities(items)

        const initial =
          items.find(item => item.commodity === 'Milk') || items[0]

        if (initial) {
          setSelectedCommodity(initial)
          setUnit(getDefaultUnit(initial.commodity))
        }

        setLoading(false)
      })
      .catch(() => {
        setError(
          'Unable to load commodities. Check whether the backend is running.'
        )
        setLoading(false)
      })
  }, [])

  // Fetch quality risk whenever the selected commodity or
  // shipment travel time changes for successfully loaded weather.
  useEffect(() => {
    if (
      !selectedCommodity ||
      !loadedWeatherCity ||
      !loadedWeatherDate
    ) {
      return
    }

    const controller = new AbortController()

    const loadQualityRisk = async () => {
      setQualityLoading(true)
      setQualityError('')
      setQualityRisk(null)

      try {
        const params = new URLSearchParams({
          commodity: selectedCommodity.commodity,
          city: loadedWeatherCity,
          selected_date: loadedWeatherDate,
          travel_time_hours: String(travelTime),
        })

        const response = await fetch(
          `${API_BASE}/quality-risk?${params.toString()}`,
          { signal: controller.signal }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.detail || 'Unable to calculate quality risk.'
          )
        }

        if (data.status !== 'success') {
          throw new Error('Unexpected quality-risk response.')
        }

        setQualityRisk(data)
      } catch (err) {
        if (err.name !== 'AbortError') {
          setQualityError(
            err.message || 'Unable to calculate quality risk.'
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setQualityLoading(false)
        }
      }
    }

    loadQualityRisk()

    return () => controller.abort()
  }, [
    selectedCommodity,
    loadedWeatherCity,
    loadedWeatherDate,
    travelTime,
  ])

  const handleCommodityChange = event => {
    const selected = commodities.find(
      item => item.commodity === event.target.value
    )

    if (selected) {
      setSelectedCommodity(selected)
      setUnit(getDefaultUnit(selected.commodity))
      setQuantity(100)
    }
  }

  // Retrieve historical weather summary and hourly observations.
  const loadHistoricalWeather = async () => {
    if (!weatherDate) {
      setWeatherError('Please select a date.')
      return
    }

    setWeatherLoading(true)
    setWeatherError('')
    setWeatherMessage('')
    setQualityRisk(null)
    setQualityError('')
    setLoadedWeatherCity('')
    setLoadedWeatherDate('')

    try {
      const summaryUrl =
        `${API_BASE}/weather/summary?city=${weatherCity}` +
        `&selected_date=${weatherDate}`

      const hourlyUrl =
        `${API_BASE}/weather?city=${weatherCity}` +
        `&selected_date=${weatherDate}`

      const [summaryResponse, hourlyResponse] = await Promise.all([
        fetch(summaryUrl),
        fetch(hourlyUrl),
      ])

      if (!summaryResponse.ok || !hourlyResponse.ok) {
        throw new Error(
          'The backend could not retrieve weather for this city and date.'
        )
      }

      const summaryData = await summaryResponse.json()
      const hourlyData = await hourlyResponse.json()

      if (
        summaryData.status !== 'success' ||
        hourlyData.status !== 'success' ||
        !summaryData.summary ||
        !Array.isArray(hourlyData.weather_records)
      ) {
        throw new Error('The weather response has an unexpected format.')
      }

      if (hourlyData.weather_records.length === 0) {
        throw new Error('No hourly weather observations were found.')
      }

      setWeatherSummary(summaryData.summary)
      setHourlyWeather(hourlyData.weather_records)

      setTemperature(
        Number(summaryData.summary.average_temperature_c.toFixed(1))
      )

      setLoadedWeatherCity(weatherCity)
      setLoadedWeatherDate(weatherDate)

      setWeatherMessage(
        `Historical weather loaded successfully: ${hourlyData.records_found} hourly observations.`
      )
    } catch (err) {
      setWeatherSummary(null)
      setHourlyWeather([])
      setLoadedWeatherCity('')
      setLoadedWeatherDate('')
      setWeatherError(
        err.message || 'Unable to retrieve historical weather.'
      )
    } finally {
      setWeatherLoading(false)
    }
  }

  const resetValues = () => {
    setQuantity(100)
    setTemperature(
      weatherSummary
        ? Number(weatherSummary.average_temperature_c.toFixed(1))
        : 25
    )
    setTravelTime(6)
    setDisruptionRate(0.08)
  }

  const results = calculateSimulation(
    temperature,
    travelTime,
    disruptionRate
  )

  const fields = [
    {
      title: 'Shipment Quantity',
      description: 'Quantity of selected commodity',
      value: quantity,
      unit,
      min: 10,
      max: 1000,
      step: 10,
      change: setQuantity,
    },
    {
      title: 'Average Temperature',
      description: 'Historical average or your own scenario value',
      value: temperature,
      unit: '°C',
      min: 0,
      max: 45,
      step: 0.1,
      change: setTemperature,
    },
    {
      title: 'Base Travel Time',
      description: 'Expected journey without disruption',
      value: travelTime,
      unit: 'hours',
      min: 1,
      max: 24,
      step: 0.5,
      change: setTravelTime,
    },
    {
      title: 'Disruption Rate',
      description: 'Expected disruptions per travel hour',
      value: disruptionRate,
      unit: '/hour',
      min: 0,
      max: 0.5,
      step: 0.01,
      change: setDisruptionRate,
    },
  ]

  return (
    <div className="simulation-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">WHAT-IF ANALYSIS</div>
          <h2>Simulation Lab</h2>
          <p>
            Configure commodity shipment conditions and explore
            how operational assumptions affect supply-chain risk.
          </p>
        </div>
        <span className="status-badge">Historical weather integration</span>
      </div>

      {loading && (
        <div className="simulation-panel">Loading commodities...</div>
      )}

      {error && (
        <div className="simulation-panel simulation-error">{error}</div>
      )}

      {!loading && !error && selectedCommodity && (
        <>
          {/* HISTORICAL WEATHER SECTION */}
          <section className="simulation-panel weather-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">HISTORICAL DATA</div>
                <h3>Weather Conditions</h3>
                <p>
                  Retrieve historical weather observations for a selected
                  city and date.
                </p>
              </div>
            </div>

            <div className="weather-controls">
              <div className="weather-field">
                <label htmlFor="weather-city">Weather city</label>
                <select
                  id="weather-city"
                  value={weatherCity}
                  onChange={event => setWeatherCity(event.target.value)}
                >
                  <option value="multan">Multan</option>
                  <option value="lahore">Lahore</option>
                </select>
              </div>

              <div className="weather-field">
                <label htmlFor="weather-date">Historical date</label>
                <input
                  id="weather-date"
                  type="date"
                  min="2023-01-01"
                  max="2025-12-31"
                  value={weatherDate}
                  onChange={event => setWeatherDate(event.target.value)}
                />
              </div>

              <button
                className="primary-button weather-button"
                type="button"
                onClick={loadHistoricalWeather}
                disabled={weatherLoading}
              >
                {weatherLoading ? 'Loading weather...' : 'Load weather data'}
              </button>
            </div>

            {weatherError && (
              <div className="weather-error">{weatherError}</div>
            )}

            {weatherMessage && (
              <div className="weather-success">{weatherMessage}</div>
            )}

            {weatherSummary && (
              <>
                <div className="weather-summary-heading">
                  <h4>
                    Daily Summary —{' '}
                    {loadedWeatherCity.charAt(0).toUpperCase() +
                      loadedWeatherCity.slice(1)}
                  </h4>
                  <span>{loadedWeatherDate}</span>
                </div>

                <div className="weather-summary-grid">
                  <div className="weather-stat">
                    <span>Average temperature</span>
                    <strong>
                      {weatherSummary.average_temperature_c.toFixed(1)} °C
                    </strong>
                  </div>

                  <div className="weather-stat">
                    <span>Minimum temperature</span>
                    <strong>
                      {weatherSummary.minimum_temperature_c.toFixed(1)} °C
                    </strong>
                  </div>

                  <div className="weather-stat">
                    <span>Maximum temperature</span>
                    <strong>
                      {weatherSummary.maximum_temperature_c.toFixed(1)} °C
                    </strong>
                  </div>

                  <div className="weather-stat">
                    <span>Average humidity</span>
                    <strong>
                      {weatherSummary.average_humidity_percent.toFixed(1)}%
                    </strong>
                  </div>

                  <div className="weather-stat">
                    <span>Total precipitation</span>
                    <strong>
                      {weatherSummary.total_precipitation_mm.toFixed(1)} mm
                    </strong>
                  </div>

                  <div className="weather-stat">
                    <span>Average wind speed</span>
                    <strong>
                      {weatherSummary.average_wind_speed_kmh.toFixed(1)} km/h
                    </strong>
                  </div>
                </div>

                <div className="weather-applied-note">
                  Historical average temperature has been applied to the
                  simulation temperature input. You can still adjust it
                  manually.
                </div>

                <div className="hourly-weather-section">
                  <h4>
                    Hourly Observations ({hourlyWeather.length})
                  </h4>

                  <div className="hourly-weather-table-wrapper">
                    <table className="hourly-weather-table">
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Temperature</th>
                          <th>Humidity</th>
                          <th>Precipitation</th>
                          <th>Wind speed</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hourlyWeather.map((record, index) => (
                          <tr key={`${record.time}-${index}`}>
                            <td>{record.time.slice(11, 16)}</td>
                            <td>{record.temperature_2m} °C</td>
                            <td>{record.relative_humidity_2m}%</td>
                            <td>{record.precipitation} mm</td>
                            <td>{record.wind_speed_10m} km/h</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>

          <div className="simulation-layout">
            <section className="simulation-panel">
              <div className="panel-heading">
                <div>
                  <h3>Simulation Parameters</h3>
                  <p>Change the inputs to explore different scenarios.</p>
                </div>
                <button
                  className="reset-button"
                  onClick={resetValues}
                  type="button"
                >
                  Reset values
                </button>
              </div>

              <div className="commodity-selector">
                <label htmlFor="simulation-commodity">
                  Select Commodity
                </label>
                <select
                  id="simulation-commodity"
                  value={selectedCommodity.commodity}
                  onChange={handleCommodityChange}
                >
                  {commodities.map(item => (
                    <option key={item.commodity} value={item.commodity}>
                      {item.commodity}
                    </option>
                  ))}
                </select>
              </div>

              <div className="commodity-profile">
                <div>
                  <span>Commodity category</span>
                  <strong>{selectedCommodity.category}</strong>
                </div>
                <div>
                  <span>Primary risk</span>
                  <strong>{selectedCommodity.primary_risk}</strong>
                </div>
                <div>
                  <span>Secondary risk</span>
                  <strong>{selectedCommodity.secondary_risk}</strong>
                </div>
                <div>
                  <span>Parameter status</span>
                  <strong>{selectedCommodity.parameter_status}</strong>
                </div>
              </div>

              <div className="parameter-grid">
                {fields.map(field => (
                  <div className="parameter-card" key={field.title}>
                    <div className="parameter-top">
                      <div>
                        <h4>{field.title}</h4>
                        <p>{field.description}</p>
                      </div>
                      <div className="parameter-value">
                        {field.value} <span>{field.unit}</span>
                      </div>
                    </div>

                    <input
                      type="range"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={field.value}
                      onChange={event =>
                        field.change(Number(event.target.value))
                      }
                    />

                    <div className="range-labels">
                      <span>{field.min}</span>
                      <span>{field.max}</span>
                    </div>

                    <input
                      className="number-input"
                      type="number"
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={field.value}
                      onChange={event => {
                        if (event.target.value === '') return
                        const number = Number(event.target.value)

                        if (number >= field.min && number <= field.max) {
                          field.change(number)
                        }
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="simulation-action">
                <div>
                  <strong>Scenario automatically updated</strong>
                  <p>
                    Transportation results respond immediately to your inputs.
                  </p>
                </div>
                <span className="calculation-status">
                  Calculation active
                </span>
              </div>
            </section>

            <aside className="scenario-panel">
              <div className="eyebrow">CURRENT SCENARIO</div>
              <h3>Shipment Overview</h3>
              <p className="scenario-description">
                Your current what-if configuration.
              </p>

              <div className="scenario-item">
                <span>Commodity</span>
                <strong>{selectedCommodity.commodity}</strong>
              </div>
              <div className="scenario-item">
                <span>Route</span>
                <strong>Multan → Lahore</strong>
              </div>
              <div className="scenario-item">
                <span>Shipment quantity</span>
                <strong>{quantity} {unit}</strong>
              </div>
              <div className="scenario-item">
                <span>Temperature</span>
                <strong>{temperature.toFixed(1)} °C</strong>
              </div>
              <div className="scenario-item">
                <span>Weather data</span>
                <strong>
                  {weatherSummary
                    ? `${loadedWeatherCity} · ${loadedWeatherDate}`
                    : 'Manual input'}
                </strong>
              </div>
              <div className="scenario-item">
                <span>Base journey</span>
                <strong>{travelTime} hours</strong>
              </div>
              <div className="scenario-item">
                <span>Disruption rate</span>
                <strong>{disruptionRate.toFixed(2)} /hour</strong>
              </div>

              <div className="scenario-note">
                <strong>Commodity risk profile</strong>
                <p>
                  Primary risk: {selectedCommodity.primary_risk}.
                  Secondary risk: {selectedCommodity.secondary_risk}.
                </p>
                <p>These are qualitative commodity assumptions.</p>
              </div>
            </aside>
          </div>

          {/* STOCHASTIC TRANSPORTATION RESULTS */}
          <section className="simulation-results">
            <div className="results-heading">
              <div>
                <div className="eyebrow">SIMULATION OUTPUT</div>
                <h3>Transportation Risk Results</h3>
                <p>
                  Calculated from your current shipment assumptions.
                </p>
              </div>
              <span className="calculation-status">
                Updated automatically
              </span>
            </div>

            <div className="results-grid">
              <div className="result-card">
                <span>Disruption probability</span>
                <strong>
                  {(results.disruptionProbability * 100).toFixed(2)}%
                </strong>
                <p>Probability of at least one disruption</p>
              </div>

              <div className="result-card">
                <span>Expected disruptions</span>
                <strong>{results.expectedDisruptions.toFixed(2)}</strong>
                <p>Average number during the journey</p>
              </div>

              <div className="result-card">
                <span>Expected delay</span>
                <strong>{results.expectedDelay.toFixed(2)} h</strong>
                <p>Average additional travel time</p>
              </div>

              <div className="result-card">
                <span>Expected travel time</span>
                <strong>{results.expectedTravelTime.toFixed(2)} h</strong>
                <p>Base journey plus expected delay</p>
              </div>

              <div className="result-card result-card-highlight">
                <span>95th percentile travel time</span>
                <strong>
                  {results.percentileTravelTime.toFixed(2)} h
                </strong>
                <p>95% of modeled journeys finish within this time</p>
              </div>
            </div>

            <div className="results-interpretation">
              <strong>Scenario interpretation</strong>
              <p>
                At a disruption rate of {disruptionRate.toFixed(2)} per hour
                over {travelTime} hours, the model estimates a
                {' '}{(results.disruptionProbability * 100).toFixed(2)}%
                {' '}chance of at least one disruption. Expected additional
                delay is {results.expectedDelay.toFixed(2)} hours.
              </p>
            </div>

            <div className="model-disclaimer">
              <strong>Transportation model assumptions and limitations</strong>
              <p>
                Disruptions follow a Poisson process with a constant rate.
                Each disruption adds an independent exponentially distributed
                delay with an illustrative mean of 1.5 hours. The 95th
                percentile is calculated from this compound distribution.
                These are scenario estimates, not live measurements or
                calibrated forecasts.
              </p>
            </div>
          </section>

          {/* COMMODITY QUALITY-RISK RESULTS */}
          <section className="simulation-results">
            <div className="results-heading">
              <div>
                <div className="eyebrow">COMMODITY QUALITY ANALYSIS</div>
                <h3>Quality Risk Assessment</h3>
                <p>
                  Historical environmental exposure combined with the
                  selected commodity sensitivity profile.
                </p>
              </div>
              <span className="calculation-status">
                {qualityLoading ? 'Calculating...' : 'API assessment'}
              </span>
            </div>

            {qualityLoading && (
              <div className="simulation-panel">
                Calculating quality risk for {selectedCommodity.commodity}...
              </div>
            )}

            {qualityError && (
              <div className="simulation-panel simulation-error">
                {qualityError}
              </div>
            )}

            {!qualityLoading && !qualityError && !qualityRisk && (
              <div className="simulation-panel">
                Load historical weather to calculate quality risk.
              </div>
            )}

            {qualityRisk && !qualityLoading && (
              <>
                <div className="results-grid">
                  <div className="result-card result-card-highlight">
                    <span>Quality risk score</span>
                    <strong>
                      {qualityRisk.quality_risk_assessment.risk_score.toFixed(2)}
                      /100
                    </strong>
                    <p>
                      {qualityRisk.quality_risk_assessment.interpretation}
                    </p>
                  </div>

                  <div className="result-card">
                    <span>Risk classification</span>
                    <strong>
                      {qualityRisk.quality_risk_assessment.risk_level}
                    </strong>
                    <p>Qualitative screening category</p>
                  </div>

                  <div className="result-card">
                    <span>Temperature exposure</span>
                    <strong>
                      {qualityRisk.exposure_scores.temperature_exposure.toFixed(1)}%
                    </strong>
                    <p>
                      Sensitivity: {qualityRisk.sensitivity_profile.temperature}
                    </p>
                  </div>

                  <div className="result-card">
                    <span>Moisture exposure</span>
                    <strong>
                      {qualityRisk.exposure_scores.moisture_exposure.toFixed(1)}%
                    </strong>
                    <p>
                      Sensitivity: {qualityRisk.sensitivity_profile.moisture}
                    </p>
                  </div>

                  <div className="result-card">
                    <span>Handling exposure</span>
                    <strong>
                      {qualityRisk.exposure_scores.handling_exposure.toFixed(1)}%
                    </strong>
                    <p>
                      Sensitivity: {qualityRisk.sensitivity_profile.handling}
                    </p>
                  </div>
                </div>

                <div className="results-interpretation">
                  <strong>Quality-risk interpretation</strong>
                  <p>
                    {qualityRisk.commodity} has a{' '}
                    {qualityRisk.quality_risk_assessment.risk_level.toLowerCase()}{' '}
                    screening classification for the selected historical
                    weather conditions in {qualityRisk.city}. The combined
                    exposure score is{' '}
                    {qualityRisk.quality_risk_assessment.risk_score.toFixed(2)}
                    /100 for a {qualityRisk.shipment_conditions.travel_time_hours}
                    -hour shipment.
                  </p>
                  <p>
                    Weather: {qualityRisk.weather_conditions.average_temperature_c} °C
                    average temperature,{' '}
                    {qualityRisk.weather_conditions.average_humidity_percent}%
                    average humidity and{' '}
                    {qualityRisk.weather_conditions.total_precipitation_mm} mm
                    precipitation.
                  </p>
                </div>

                <div className="model-disclaimer">
                  <strong>Quality model assumptions and limitations</strong>
                  <p>
                    {qualityRisk.model_information.disclaimer}
                    {' '}The qualitative sensitivity weights and exposure
                    thresholds are initial illustrative assumptions. This
                    assessment is not a calibrated prediction of spoilage,
                    food safety, physical damage or actual quality loss.
                  </p>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
