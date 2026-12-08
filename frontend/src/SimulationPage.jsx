
import { useState } from 'react'

export default function SimulationPage() {
  const [quantity, setQuantity] = useState(100)
  const [temperature, setTemperature] = useState(25)
  const [travelTime, setTravelTime] = useState(6)
  const [disruptionRate, setDisruptionRate] = useState(0.08)

  const fields = [
    {
      title: 'Shipment Quantity',
      description: 'Volume of milk being transported',
      value: quantity,
      unit: 'litres',
      min: 10,
      max: 1000,
      step: 10,
      change: setQuantity,
    },
    {
      title: 'Average Temperature',
      description: 'Average temperature along the route',
      value: temperature,
      unit: '°C',
      min: 0,
      max: 45,
      step: 1,
      change: setTemperature,
    },
    {
      title: 'Base Travel Time',
      description: 'Expected journey duration without disruption',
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

  const resetValues = () => {
    setQuantity(100)
    setTemperature(25)
    setTravelTime(6)
    setDisruptionRate(0.08)
  }

  return (
    <div className="simulation-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">WHAT-IF ANALYSIS</div>
          <h2>Simulation Lab</h2>
          <p>
            Configure shipment conditions and explore how changing
            operational assumptions affects supply-chain risk.
          </p>
        </div>
        <span className="status-badge">Simulation workspace</span>
      </div>

      <div className="simulation-layout">
        <section className="simulation-panel">
          <div className="panel-heading">
            <div>
              <h3>Simulation Parameters</h3>
              <p>Adjust the assumptions for your shipment scenario.</p>
            </div>
            <button className="reset-button" onClick={resetValues}>
              Reset values
            </button>
          </div>

          <div className="parameter-grid">
            {fields.map((field) => (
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
                  onChange={(event) =>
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
                  onChange={(event) =>
                    field.change(Number(event.target.value))
                  }
                />
              </div>
            ))}
          </div>

          <div className="simulation-action">
            <div>
              <strong>Ready to configure your scenario?</strong>
              <p>
                The simulation engine will be connected to these
                parameters in the next development step.
              </p>
            </div>
            <button className="primary-button" disabled>
              Simulation engine coming next
            </button>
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
            <strong>Milk</strong>
          </div>
          <div className="scenario-item">
            <span>Route</span>
            <strong>Multan → Lahore</strong>
          </div>
          <div className="scenario-item">
            <span>Shipment quantity</span>
            <strong>{quantity} litres</strong>
          </div>
          <div className="scenario-item">
            <span>Temperature</span>
            <strong>{temperature} °C</strong>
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
            <strong>Model note</strong>
            <p>
              These are adjustable assumptions, not live shipment
              measurements. Results will be calculated by the Python
              stochastic models after backend integration.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
