import { useEffect, useMemo, useState } from 'react'
import { CloudSun, Thermometer, Droplets, Package, RotateCcw } from 'lucide-react'
import { Badge, Card, Field, Kpi, Loading, Meter, Notice, PageHeader, Rows, Slider } from '../components/ui'
import Chart, { COLORS, histogram } from '../components/Chart'
import { CITY_OPTIONS, fmt, getDefaultUnit, getJson, pkr, riskTone, useApi } from '../lib/api'
import {
  DEFAULT_DISRUPTION_RATE,
  DETERIORATION,
  MEAN_DELAY,
  calculateSimulation,
  delayCDF,
  poissonPmf,
  qualityLossPercent,
} from '../lib/sim'

const capitalise = s => s.charAt(0).toUpperCase() + s.slice(1)

export default function SimulationLab() {
  const commodityState = useApi('/api/commodities')
  const prices = useApi('/api/prices')
  const backend = useApi('/api/dashboard-data')
  const commodities = useMemo(() => commodityState.data?.commodities ?? [], [commodityState.data])

  const [commodityName, setCommodityName] = useState('Milk')
  const [quantity, setQuantity] = useState(100)
  const [temperature, setTemperature] = useState(25)
  const [travelTime, setTravelTime] = useState(6)
  const [rate, setRate] = useState(DEFAULT_DISRUPTION_RATE)

  const [city, setCity] = useState('multan')
  const [date, setDate] = useState('2025-06-15')
  const [weather, setWeather] = useState(null)
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherError, setWeatherError] = useState('')

  const [quality, setQuality] = useState(null)
  const [qualityLoading, setQualityLoading] = useState(false)
  const [qualityError, setQualityError] = useState('')

  const commodity = commodities.find(c => c.commodity === commodityName) ?? commodities[0]
  const unit = commodity ? getDefaultUnit(commodity.commodity) : 'KG'

  const loadWeather = async () => {
    if (!date) return setWeatherError('Please select a date.')
    setWeatherLoading(true)
    setWeatherError('')
    setWeather(null)
    setQuality(null)
    try {
      const q = `city=${city}&selected_date=${date}`
      const [summary, hourly] = await Promise.all([
        getJson(`/api/weather/summary?${q}`),
        getJson(`/api/weather?${q}`),
      ])
      if (!summary.summary || !Array.isArray(hourly.weather_records) || !hourly.weather_records.length) {
        throw new Error('No hourly weather observations were found.')
      }
      setWeather({ city, date, summary: summary.summary, hourly: hourly.weather_records })
      if (summary.summary.average_temperature_c != null) {
        setTemperature(Number(summary.summary.average_temperature_c.toFixed(1)))
      }
    } catch (err) {
      setWeatherError(err.message || 'Unable to retrieve historical weather.')
    } finally {
      setWeatherLoading(false)
    }
  }

  // Quality-risk assessment: recalculated whenever the loaded weather,
  // commodity or travel time changes.
  useEffect(() => {
    if (!weather || !commodity) return undefined
    const controller = new AbortController()
    setQualityLoading(true)
    setQualityError('')
    const params = new URLSearchParams({
      commodity: commodity.commodity,
      city: weather.city,
      selected_date: weather.date,
      travel_time_hours: String(travelTime),
    })
    getJson(`/api/quality-risk?${params}`, { signal: controller.signal })
      .then(setQuality)
      .catch(err => {
        if (err.name !== 'AbortError') {
          setQuality(null)
          setQualityError(err.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setQualityLoading(false)
      })
    return () => controller.abort()
  }, [weather, commodity, travelTime])

  const reset = () => {
    setQuantity(100)
    setTravelTime(6)
    setRate(DEFAULT_DISRUPTION_RATE)
    setTemperature(weather ? Number(weather.summary.average_temperature_c.toFixed(1)) : 25)
  }

  const sim = calculateSimulation(temperature, travelTime, rate)
  const lossExpected = qualityLossPercent(temperature, sim.expectedTravelTime)
  const lossP95 = qualityLossPercent(temperature, sim.percentileTravelTime)

  const priceRow = prices.data?.summary.find(
    p => p.commodity === commodity?.commodity && p.market === 'Lahore',
  )
  const priceMatches = priceRow && priceRow.unit.toLowerCase() === unit.toLowerCase()
  const expectedLossPkr = priceMatches ? quantity * priceRow.mean_price * (lossExpected / 100) : null

  const cdfX = Array.from({ length: 61 }, (_, i) => travelTime + (i * Math.max(travelTime * 1.5, 12)) / 60)
  const cdfY = cdfX.map(x => delayCDF(x - travelTime, sim.expectedDisruptions, MEAN_DELAY))
  const pmf = poissonPmf(sim.expectedDisruptions, 8)
  const hours = Array.from({ length: 49 }, (_, i) => i * 0.5)

  const e = quality?.exposure_scores

  return (
    <>
      <PageHeader
        title="Simulation Lab"
        subtitle="What-if analysis of transportation delay, product deterioration and quality risk. Change any assumption and results update immediately."
        actions={<button className="btn" onClick={reset}><RotateCcw size={15} /> Reset values</button>}
      />

      {commodityState.error && <Notice tone="error" title="Could not load commodities">{commodityState.error}</Notice>}
      {commodityState.loading && <Loading />}

      {commodity && (
        <div className="stack">
          {/* 1. Inputs */}
          <div className="grid g-main">
            <Card title="Simulation inputs" subtitle="Scenario assumptions for one shipment">
              <div className="grid g2">
                <Field label="Commodity">
                  <select className="select" value={commodity.commodity} onChange={ev => { setCommodityName(ev.target.value); setQuantity(100) }}>
                    {commodities.map(c => <option key={c.commodity}>{c.commodity}</option>)}
                  </select>
                </Field>
                <Slider label="Shipment quantity" value={quantity} unit={unit} min={10} max={1000} step={10} onChange={setQuantity} />
                <Slider label="Base travel time" value={travelTime} unit="h" min={1} max={24} step={0.5} onChange={setTravelTime} />
                <Slider label="Disruption rate" value={rate} unit="/hour" min={0} max={0.5} step={0.01} onChange={setRate} />
                <Slider label="Average temperature" value={temperature} unit="°C" min={0} max={45} step={0.1} onChange={setTemperature} />
              </div>
            </Card>

            <Card title="Historical weather" subtitle="Load observed weather to set temperature and enable quality risk" right={<CloudSun size={18} color={COLORS.tealDark} />}>
              <div className="stack">
                <Field label="City">
                  <select className="select" value={city} onChange={ev => setCity(ev.target.value)}>
                    {CITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
                <Field label="Date" hint="Data available 2023-01-01 to 2025-12-31">
                  <input className="input" type="date" min="2023-01-01" max="2025-12-31" value={date} onChange={ev => setDate(ev.target.value)} />
                </Field>
                <button className="btn teal" onClick={loadWeather} disabled={weatherLoading}>
                  {weatherLoading ? 'Loading weather…' : 'Load weather data'}
                </button>
                {weatherError && <Notice tone="error">{weatherError}</Notice>}
                {weather && (
                  <Notice tone="ok">
                    {capitalise(weather.city)} · {weather.date}: {weather.hourly.length} hourly observations loaded.
                  </Notice>
                )}
              </div>
            </Card>
          </div>

          {weather && (
            <Card title={`Weather on ${weather.date} — ${capitalise(weather.city)}`} subtitle="Hourly observations from the validated dataset">
              <div className="grid g4">
                <Kpi label="Average temperature" value={fmt(weather.summary.average_temperature_c, 1)} unit="°C" note={`${fmt(weather.summary.minimum_temperature_c, 1)} – ${fmt(weather.summary.maximum_temperature_c, 1)} °C`} icon={Thermometer} />
                <Kpi label="Average humidity" value={fmt(weather.summary.average_humidity_percent, 1)} unit="%" icon={Droplets} />
                <Kpi label="Precipitation" value={fmt(weather.summary.total_precipitation_mm, 1)} unit="mm" icon={CloudSun} />
                <Kpi label="Average wind" value={fmt(weather.summary.average_wind_speed_kmh, 1)} unit="km/h" icon={CloudSun} />
              </div>
              <div className="mt">
                <Chart
                  height={240}
                  data={[{
                    type: 'scatter', mode: 'lines+markers',
                    x: weather.hourly.map(r => r.time.slice(11, 16)),
                    y: weather.hourly.map(r => r.temperature_2m),
                    line: { color: COLORS.navy, width: 2 }, marker: { size: 5, color: COLORS.teal },
                    hovertemplate: '%{x}: %{y:.1f} °C<extra></extra>',
                  }]}
                  layout={{ xaxis: { title: { text: 'Hour' } }, yaxis: { title: { text: 'Temperature (°C)' } } }}
                />
              </div>
            </Card>
          )}

          {/* 2. Transportation results */}
          <div className="grid g4">
            <Kpi label="Disruption probability" value={fmt(sim.disruptionProbability * 100)} unit="%" note="At least one disruption" />
            <Kpi label="Expected disruptions" value={fmt(sim.expectedDisruptions)} note="Per journey" />
            <Kpi label="Expected travel time" value={fmt(sim.expectedTravelTime)} unit="h" note={`Includes ${fmt(sim.expectedDelay)} h expected delay`} />
            <Kpi label="95th percentile time" value={fmt(sim.percentileTravelTime)} unit="h" note="95% of journeys finish within" />
          </div>

          <div className="grid g2">
            <Card title="Probability of arriving on time" subtitle="Cumulative distribution of total travel time">
              <Chart
                data={[{ type: 'scatter', mode: 'lines', x: cdfX, y: cdfY, line: { color: COLORS.navy, width: 2.5 }, fill: 'tozeroy', fillcolor: 'rgba(18,163,176,0.12)', hovertemplate: 'By %{x:.1f} h: %{y:.1%}<extra></extra>' }]}
                layout={{
                  xaxis: { title: { text: 'Travel time (hours)' } },
                  yaxis: { title: { text: 'Probability' }, tickformat: '.0%', range: [0, 1.02] },
                  shapes: [{ type: 'line', x0: sim.percentileTravelTime, x1: sim.percentileTravelTime, y0: 0, y1: 0.95, line: { color: COLORS.red, dash: 'dash', width: 1.5 } }],
                  annotations: [{ x: sim.percentileTravelTime, y: 0.95, text: 'P95', showarrow: false, xanchor: 'left', font: { color: COLORS.red } }],
                }}
              />
            </Card>
            <Card title="Disruptions per journey" subtitle="Poisson probability mass function">
              <Chart
                data={[{ type: 'bar', x: pmf.map((_, k) => k), y: pmf, marker: { color: COLORS.teal }, hovertemplate: '%{x} disruptions: %{y:.1%}<extra></extra>' }]}
                layout={{ xaxis: { title: { text: 'Number of disruptions' }, dtick: 1 }, yaxis: { title: { text: 'Probability' }, tickformat: '.0%' } }}
              />
            </Card>
          </div>

          {/* 3. Deterioration and financial exposure */}
          <div className="grid g-main">
            <Card title="Quality retention over time" subtitle={`Temperature-dependent exponential decay at ${fmt(temperature, 1)} °C`}>
              <Chart
                data={[
                  { type: 'scatter', mode: 'lines', name: 'This scenario', x: hours, y: hours.map(h => 100 - qualityLossPercent(temperature, h)), line: { color: COLORS.navy, width: 2.5 }, hovertemplate: '%{x} h: %{y:.1f}%<extra></extra>' },
                  { type: 'scatter', mode: 'lines', name: `${DETERIORATION.referenceTemp} °C reference`, x: hours, y: hours.map(h => 100 - qualityLossPercent(DETERIORATION.referenceTemp, h)), line: { color: COLORS.grid, width: 2, dash: 'dot' }, hovertemplate: '%{x} h: %{y:.1f}%<extra>20 °C</extra>' },
                ]}
                layout={{
                  showlegend: true, legend: { orientation: 'h', y: 1.12 },
                  xaxis: { title: { text: 'Hours in transit' } }, yaxis: { title: { text: 'Remaining quality (%)' }, range: [0, 100] },
                  shapes: [{ type: 'line', x0: sim.expectedTravelTime, x1: sim.expectedTravelTime, y0: 0, y1: 1, yref: 'paper', line: { color: COLORS.teal, dash: 'dash', width: 1.5 } }],
                }}
              />
            </Card>
            <Card title="Scenario loss estimate" subtitle="Illustrative generic deterioration model">
              <Rows
                items={[
                  ['Expected quality loss', `${fmt(lossExpected)} %`],
                  ['Quality loss at P95 time', `${fmt(lossP95)} %`],
                  ['Historical Lahore price', priceMatches ? `PKR ${fmt(priceRow.mean_price)} / ${unit}` : 'No matching price data'],
                  ['Expected financial loss', priceMatches ? pkr(expectedLossPkr) : 'Data required'],
                ]}
              />
              <div className="mt">
                <Notice tone="warn">
                  Uses base rate {DETERIORATION.baseRate}/h, Q10 = {DETERIORATION.q10}, reference {DETERIORATION.referenceTemp} °C. These are illustrative, not calibrated to {commodity.commodity}.
                </Notice>
              </div>
            </Card>
          </div>

          {/* 4. Quality risk assessment */}
          <Card
            title="Quality Risk Assessment"
            subtitle="Historical weather exposure combined with the commodity sensitivity profile"
            right={quality && <Badge tone={riskTone(quality.quality_risk_assessment.risk_level)}>{quality.quality_risk_assessment.risk_level} risk</Badge>}
          >
            {!weather && <Notice tone="info">Load historical weather above to calculate the quality risk for {commodity.commodity}.</Notice>}
            {qualityLoading && <Loading>Calculating quality risk…</Loading>}
            {qualityError && <Notice tone="error">{qualityError}</Notice>}
            {quality && !qualityLoading && (
              <div className="stack">
                <div className="grid g-main">
                  <div>
                    <div className="gauge-num">{fmt(quality.quality_risk_assessment.risk_score, 1)}<small> / 100</small></div>
                    <div className="mt"><Meter value={quality.quality_risk_assessment.risk_score} tone={riskTone(quality.quality_risk_assessment.risk_level)} /></div>
                    <p className="kpi-note mt">{quality.quality_risk_assessment.interpretation}</p>
                    <div className="mt">
                      <Chart
                        height={220}
                        data={[{
                          type: 'bar', orientation: 'h',
                          y: ['Handling', 'Moisture', 'Temperature'],
                          x: [e.handling_exposure, e.moisture_exposure, e.temperature_exposure],
                          marker: { color: [COLORS.navy, COLORS.teal, COLORS.amber] },
                          hovertemplate: '%{y}: %{x:.1f}%<extra></extra>',
                        }]}
                        layout={{ margin: { l: 90, r: 16, t: 6, b: 40 }, xaxis: { range: [0, 100], title: { text: 'Exposure (%)' } } }}
                      />
                    </div>
                  </div>
                  <div className="stack">
                    <Rows items={[
                      ['Temperature exposure', `${fmt(e.temperature_exposure, 1)} %  (${quality.sensitivity_profile.temperature})`],
                      ['Moisture exposure', `${fmt(e.moisture_exposure, 1)} %  (${quality.sensitivity_profile.moisture})`],
                      ['Handling exposure', `${fmt(e.handling_exposure, 1)} %  (${quality.sensitivity_profile.handling})`],
                      ['Average temperature', `${fmt(quality.weather_conditions.average_temperature_c, 1)} °C`],
                      ['Average humidity', `${fmt(quality.weather_conditions.average_humidity_percent, 1)} %`],
                      ['Precipitation', `${fmt(quality.weather_conditions.total_precipitation_mm, 1)} mm`],
                    ]} />
                  </div>
                </div>
                <Notice tone="info" title="Interpretation">
                  {quality.commodity} has a {quality.quality_risk_assessment.risk_level.toLowerCase()} screening risk under the weather in {capitalise(quality.city)} on {quality.date}. The combined score is {fmt(quality.quality_risk_assessment.risk_score, 1)}/100 for a {quality.shipment_conditions.travel_time_hours}-hour journey, driven mainly by {[['temperature', e.temperature_exposure], ['moisture', e.moisture_exposure], ['handling', e.handling_exposure]].sort((a, b) => b[1] - a[1])[0][0]} exposure.
                </Notice>
                <Notice tone="warn" title="Model assumptions and limitations">
                  {quality.model_information.disclaimer} This is a screening indicator, not a prediction of spoilage, food safety, physical damage or actual quality loss.
                </Notice>
              </div>
            )}
          </Card>

          {/* 5. Backend simulation results */}
          <Card title="Stochastic simulation results" subtitle="10,000 shipments simulated by the Python model (fixed assumptions, independent of the sliders above)">
            {backend.loading && <Loading />}
            {backend.error && <Notice tone="error">{backend.error}</Notice>}
            {backend.data && (
              <div className="grid g2">
                <Chart height={250} data={[histogram(backend.data.charts.travel_times, { color: COLORS.navy })]} layout={{ xaxis: { title: { text: 'Travel time (hours)' } }, yaxis: { title: { text: 'Shipments' } } }} />
                <Chart height={250} data={[histogram(backend.data.charts.quality_values, { color: COLORS.teal })]} layout={{ xaxis: { title: { text: 'Remaining quality (%)' } }, yaxis: { title: { text: 'Shipments' } } }} />
              </div>
            )}
          </Card>

          <Notice tone="info" title="Distributions and assumptions">
            Disruptions follow a Poisson process with rate {fmt(rate)} per hour. Each disruption adds an independent exponential delay with illustrative mean {MEAN_DELAY} h. The 95th percentile is computed from this compound distribution. These are scenario estimates, not live measurements or calibrated forecasts.
          </Notice>
        </div>
      )}
    </>
  )
}
