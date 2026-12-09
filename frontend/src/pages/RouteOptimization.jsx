import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, CloudSun, Trophy } from 'lucide-react'
import { Badge, Card, DataTable, Field, Loading, Notice, PageHeader, Rows } from '../components/ui'
import Chart, { COLORS } from '../components/Chart'
import { fmt, getDefaultUnit, getJson, pkr, riskTone, useApi } from '../lib/api'
import { DEFAULT_DISRUPTION_RATE, calculateSimulation, qualityLossPercent } from '../lib/sim'

const ROUTE_IDS = ['R001', 'R002']
const toNum = v => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v))
const strOf = v => (v === null || v === undefined ? '' : String(v))

// Where a value came from: CSV dataset, typed by the user, a model
// assumption, a backend calculation, or not available at all.
function Source({ kind }) {
  const map = {
    csv: ['Dataset', 'teal'],
    user: ['User-entered', 'info'],
    assume: ['Assumption', 'mod'],
    calc: ['Calculated', 'teal'],
    missing: ['Data required', 'neutral'],
  }
  const [label, tone] = map[kind]
  return <Badge tone={tone}>{label}</Badge>
}

function NumberInput({ value, onChange, source, ...rest }) {
  return (
    <div className="stack" style={{ gap: 5 }}>
      <input className="input" type="number" min="0" step="any" value={value} onChange={ev => onChange(ev.target.value)} {...rest} />
      <span><Source kind={value === '' ? 'missing' : source} /></span>
    </div>
  )
}

export default function RouteOptimization() {
  const routeState = useApi('/api/route-data')
  const vehicleState = useApi('/api/vehicle-data')
  const commodityState = useApi('/api/commodities')
  const prices = useApi('/api/prices')

  const routes = useMemo(() => routeState.data?.routes ?? [], [routeState.data])
  const vehicles = useMemo(() => vehicleState.data?.vehicles ?? [], [vehicleState.data])
  const commodities = commodityState.data?.commodities ?? []

  const [commodityName, setCommodityName] = useState('Milk')
  const [vehicleType, setVehicleType] = useState('Medium truck')
  const [quantity, setQuantity] = useState(100)
  const [date, setDate] = useState('2025-06-15')
  const [rate, setRate] = useState(String(DEFAULT_DISRUPTION_RATE))

  const [freight, setFreight] = useState('')
  const [fixedCost, setFixedCost] = useState('')
  const [capacity, setCapacity] = useState('')
  const [inputs, setInputs] = useState({ R001: { d: '', t: '', temp: '' }, R002: { d: '', t: '', temp: '' } })
  const [weatherMsg, setWeatherMsg] = useState('')
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [quality, setQuality] = useState({})

  const csvRoute = id => routes.find(r => r.route_id === id)
  const vehicle = vehicles.find(v => v.vehicle_type === vehicleType)

  // Prefill from the dataset whenever a verified value exists.
  useEffect(() => {
    setInputs(prev => {
      const next = { ...prev }
      ROUTE_IDS.forEach(id => {
        const r = routes.find(x => x.route_id === id)
        if (!r) return
        next[id] = {
          ...next[id],
          d: next[id].d || strOf(r.distance_km),
          t: next[id].t || strOf(r.base_travel_time_hours),
        }
      })
      return next
    })
  }, [routes])

  useEffect(() => {
    setFreight(strOf(vehicle?.freight_rate_pkr_per_km))
    setFixedCost(strOf(vehicle?.fixed_trip_cost_pkr))
    setCapacity(strOf(vehicle?.capacity_kg))
  }, [vehicle])

  const setField = (id, key, value) =>
    setInputs(prev => ({ ...prev, [id]: { ...prev[id], [key]: value } }))

  const commodity = commodities.find(c => c.commodity === commodityName)
  const unit = getDefaultUnit(commodityName)

  const loadWeather = async () => {
    setWeatherLoading(true)
    setWeatherMsg('')
    try {
      const updates = {}
      for (const id of ROUTE_IDS) {
        const r = csvRoute(id)
        if (!r) continue
        const summary = await getJson(`/api/weather/summary?city=${r.origin.toLowerCase()}&selected_date=${date}`)
        updates[id] = summary.summary.average_temperature_c
      }
      setInputs(prev => {
        const next = { ...prev }
        Object.entries(updates).forEach(([id, t]) => {
          next[id] = { ...next[id], temp: t == null ? '' : String(Number(t.toFixed(1))) }
        })
        return next
      })
      setWeatherMsg(`Origin temperatures loaded for ${date}.`)
    } catch (err) {
      setWeatherMsg(err.message)
    } finally {
      setWeatherLoading(false)
    }
  }

  const lambda = toNum(rate) ?? DEFAULT_DISRUPTION_RATE

  const results = ROUTE_IDS.map(id => {
    const r = csvRoute(id)
    const input = inputs[id]
    const d = toNum(input.d)
    const t = toNum(input.t)
    const temp = toNum(input.temp)
    const f = toNum(freight)
    const fixed = toNum(fixedCost)
    const cap = toNum(capacity)

    const sim = t != null && t > 0 ? calculateSimulation(temp ?? 25, t, lambda) : null
    const trips = cap && unit === 'KG' ? Math.max(1, Math.ceil(quantity / cap)) : 1
    const transportCost = d != null && f != null ? trips * (d * f + (fixed ?? 0)) : null

    const priceRow = r && prices.data?.summary.find(
      p => p.commodity === commodityName && p.market === r.destination,
    )
    const priceOk = priceRow && priceRow.unit.toLowerCase() === unit.toLowerCase()
    const lossPct = sim && temp != null ? qualityLossPercent(temp, sim.expectedTravelTime) : null
    const expectedLoss = lossPct != null && priceOk ? quantity * priceRow.mean_price * (lossPct / 100) : null
    const total = transportCost != null && expectedLoss != null ? transportCost + expectedLoss : null

    return { id, r, d, t, temp, sim, trips, transportCost, lossPct, expectedLoss, total, priceRow: priceOk ? priceRow : null, fixedMissing: fixed == null }
  })

  // Quality risk from the backend, only when travel time is known.
  const qualityKey = results.map(x => `${x.id}:${x.sim?.expectedTravelTime?.toFixed(2)}`).join('|') + commodityName + date
  useEffect(() => {
    const controller = new AbortController()
    setQuality({})
    results.forEach(x => {
      if (!x.r || !x.sim) return
      const params = new URLSearchParams({
        commodity: commodityName,
        city: x.r.origin.toLowerCase(),
        selected_date: date,
        travel_time_hours: String(Math.min(72, Math.max(0.5, x.sim.expectedTravelTime))),
      })
      getJson(`/api/quality-risk?${params}`, { signal: controller.signal })
        .then(data => setQuality(prev => ({ ...prev, [x.id]: data })))
        .catch(() => {})
    })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qualityKey])

  const complete = results.filter(x => x.total != null)
  const best = complete.length === 2 ? complete.reduce((a, b) => (a.total <= b.total ? a : b)) : null

  const missing = []
  results.forEach(x => {
    const name = x.r ? `${x.r.origin} → ${x.r.destination}` : x.id
    if (x.d == null) missing.push(`${name}: distance`)
    if (x.t == null) missing.push(`${name}: base travel time`)
    if (x.temp == null) missing.push(`${name}: temperature`)
  })
  if (toNum(freight) == null) missing.push('Freight rate (PKR/km) for the selected vehicle')

  const loading = routeState.loading || vehicleState.loading || commodityState.loading
  const loadError = routeState.error || vehicleState.error || commodityState.error

  return (
    <>
      <PageHeader
        title="Route Optimization"
        subtitle="Compare Multan–Lahore corridor routes on travel time, transport cost, commodity risk and expected financial loss."
      />

      {loading && <Loading />}
      {loadError && <Notice tone="error" title="Could not load route data">{loadError}</Notice>}

      {!loading && !loadError && (
        <div className="stack">
          <Notice tone="info" title="How to read this page">
            Route distance, travel time and vehicle costs are not yet verified in the project datasets, so no values are invented. Enter verified numbers below; every figure is labelled as <Source kind="csv" /> <Source kind="user" /> <Source kind="assume" /> or <Source kind="calc" />. Results that need missing inputs show “Data required”.
          </Notice>

          <Card title="Shipment and vehicle" subtitle="Selected vehicle values prefill from the dataset when available">
            <div className="form-grid">
              <Field label="Commodity">
                <select className="select" value={commodityName} onChange={ev => setCommodityName(ev.target.value)}>
                  {commodities.map(c => <option key={c.commodity}>{c.commodity}</option>)}
                </select>
              </Field>
              <Field label={`Shipment quantity (${unit})`}>
                <input className="input" type="number" min="1" value={quantity} onChange={ev => setQuantity(Math.max(1, Number(ev.target.value) || 1))} />
              </Field>
              <Field label="Vehicle">
                <select className="select" value={vehicleType} onChange={ev => setVehicleType(ev.target.value)}>
                  {vehicles.map(v => <option key={v.vehicle_type}>{v.vehicle_type}</option>)}
                </select>
              </Field>
              <Field label="Departure date" hint="Used for weather (2023–2025)">
                <input className="input" type="date" min="2023-01-01" max="2025-12-31" value={date} onChange={ev => setDate(ev.target.value)} />
              </Field>
              <Field label="Freight rate (PKR/km)"><NumberInput value={freight} onChange={setFreight} source={vehicle?.freight_rate_pkr_per_km != null ? 'csv' : 'user'} /></Field>
              <Field label="Fixed trip cost (PKR)"><NumberInput value={fixedCost} onChange={setFixedCost} source={vehicle?.fixed_trip_cost_pkr != null ? 'csv' : 'user'} /></Field>
              <Field label="Capacity (kg)" hint="Used for trips when unit is KG"><NumberInput value={capacity} onChange={setCapacity} source={vehicle?.capacity_kg != null ? 'csv' : 'user'} /></Field>
              <Field label="Disruption rate (per hour)"><NumberInput value={rate} onChange={setRate} source="assume" /></Field>
            </div>
            {vehicle && (
              <p className="kpi-note mt">
                Refrigeration: {vehicle.refrigeration_available}. Dataset status: {vehicle.data_status}.
                {commodity && ` ${commodityName} storage requirement: ${commodity.storage_requirement}.`}
              </p>
            )}
          </Card>

          <div className="grid g2">
            {results.map(x => (
              <div key={x.id} className={`route-card ${best?.id === x.id ? 'best' : ''}`}>
                <div className="card-head">
                  <div className="route-title">
                    {x.r?.origin} <ArrowRight size={16} /> {x.r?.destination}
                  </div>
                  {best?.id === x.id && <Badge tone="teal"><Trophy size={12} /> Recommended</Badge>}
                </div>
                <div className="form-grid">
                  <Field label="Distance (km)"><NumberInput value={inputs[x.id].d} onChange={v => setField(x.id, 'd', v)} source={x.r?.distance_km != null ? 'csv' : 'user'} /></Field>
                  <Field label="Base travel time (h)"><NumberInput value={inputs[x.id].t} onChange={v => setField(x.id, 't', v)} source={x.r?.base_travel_time_hours != null ? 'csv' : 'user'} /></Field>
                  <Field label="Average temperature (°C)"><NumberInput value={inputs[x.id].temp} onChange={v => setField(x.id, 'temp', v)} source="user" /></Field>
                </div>
                <p className="kpi-note mt">Dataset status: {x.r?.data_status ?? '—'}</p>
              </div>
            ))}
          </div>

          <div className="no-print">
            <button className="btn teal" onClick={loadWeather} disabled={weatherLoading}>
              <CloudSun size={16} /> {weatherLoading ? 'Loading…' : 'Fill temperatures from historical weather'}
            </button>
            {weatherMsg && <span className="kpi-note" style={{ marginLeft: 12 }}>{weatherMsg}</span>}
          </div>

          <Card title="Route comparison" subtitle="Values depend on the inputs above">
            <DataTable
              columns={[
                { key: 'm', label: 'Metric', render: r => r.label },
                ...results.map((x, i) => ({
                  key: x.id, label: `${x.r?.origin} → ${x.r?.destination}`, num: true,
                  render: r => r.values[i],
                })),
                { key: 's', label: 'Basis', render: r => <Source kind={r.source} /> },
              ]}
              rows={[
                { label: 'Distance', values: results.map(x => (x.d != null ? `${fmt(x.d, 0)} km` : <span className="missing">Data required</span>)), source: 'user' },
                { label: 'Base travel time', values: results.map(x => (x.t != null ? `${fmt(x.t)} h` : <span className="missing">Data required</span>)), source: 'user' },
                { label: 'Expected travel time', values: results.map(x => (x.sim ? `${fmt(x.sim.expectedTravelTime)} h` : <span className="missing">Data required</span>)), source: 'calc' },
                { label: '95th percentile time', values: results.map(x => (x.sim ? `${fmt(x.sim.percentileTravelTime)} h` : <span className="missing">Data required</span>)), source: 'calc' },
                { label: 'Disruption probability', values: results.map(x => (x.sim ? `${fmt(x.sim.disruptionProbability * 100, 1)} %` : <span className="missing">Data required</span>)), source: 'assume' },
                { label: 'Transport cost', values: results.map(x => (x.transportCost != null ? pkr(x.transportCost) : <span className="missing">Data required</span>)), source: 'calc' },
                { label: 'Expected quality loss', values: results.map(x => (x.lossPct != null ? `${fmt(x.lossPct)} %` : <span className="missing">Data required</span>)), source: 'assume' },
                { label: 'Expected financial loss', values: results.map(x => (x.expectedLoss != null ? pkr(x.expectedLoss) : <span className="missing">{x.priceRow ? 'Data required' : 'No price data'}</span>)), source: 'assume' },
                { label: 'Total expected cost', values: results.map(x => (x.total != null ? pkr(x.total) : <span className="missing">Data required</span>)), source: 'calc' },
                {
                  label: 'Quality risk score',
                  values: results.map(x => {
                    const q = quality[x.id]
                    return q ? <Badge tone={riskTone(q.quality_risk_assessment.risk_level)}>{fmt(q.quality_risk_assessment.risk_score, 1)} · {q.quality_risk_assessment.risk_level}</Badge> : <span className="missing">Data required</span>
                  }),
                  source: 'calc',
                },
              ]}
            />
          </Card>

          {complete.length > 0 && (
            <div className="grid g2">
              <Card title="Cost breakdown" subtitle="Transport cost plus expected financial loss (PKR)">
                <Chart
                  data={[
                    { type: 'bar', name: 'Transport cost', x: complete.map(x => `${x.r.origin} → ${x.r.destination}`), y: complete.map(x => x.transportCost), marker: { color: COLORS.navy } },
                    { type: 'bar', name: 'Expected loss', x: complete.map(x => `${x.r.origin} → ${x.r.destination}`), y: complete.map(x => x.expectedLoss), marker: { color: COLORS.teal } },
                  ]}
                  layout={{ barmode: 'stack', showlegend: true, legend: { orientation: 'h', y: 1.15 }, yaxis: { title: { text: 'PKR' } } }}
                />
              </Card>
              <Card title="Travel time" subtitle="Expected versus 95th percentile (hours)">
                <Chart
                  data={[
                    { type: 'bar', name: 'Expected', x: results.filter(x => x.sim).map(x => `${x.r.origin} → ${x.r.destination}`), y: results.filter(x => x.sim).map(x => x.sim.expectedTravelTime), marker: { color: COLORS.teal } },
                    { type: 'bar', name: 'P95', x: results.filter(x => x.sim).map(x => `${x.r.origin} → ${x.r.destination}`), y: results.filter(x => x.sim).map(x => x.sim.percentileTravelTime), marker: { color: COLORS.navy } },
                  ]}
                  layout={{ barmode: 'group', showlegend: true, legend: { orientation: 'h', y: 1.15 }, yaxis: { title: { text: 'Hours' } } }}
                />
              </Card>
            </div>
          )}

          <Card title="Recommendation">
            {best ? (
              <div className="stack">
                <Notice tone="ok" title={`Recommended: ${best.r.origin} → ${best.r.destination}`}>
                  Lowest total expected cost ({pkr(best.total)}) among the two routes, from the values entered. Note that the two routes run in opposite directions, so they carry different destination prices and weather.
                </Notice>
                <Rows items={complete.map(x => [`${x.r.origin} → ${x.r.destination}`, pkr(x.total)])} />
              </div>
            ) : (
              <div className="stack">
                <Notice tone="warn" title="Recommendation not available yet">
                  A route can only be recommended when both routes have distance, travel time, temperature, freight rate and a matching commodity price. Missing:
                  <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                    {missing.map(m => <li key={m}>{m}</li>)}
                    {results.some(x => !x.priceRow) && <li>Historical price for {commodityName} ({unit}) — only Milk, Eggs and Poultry have price data</li>}
                  </ul>
                </Notice>
              </div>
            )}
          </Card>

          <Notice tone="warn" title="Assumptions and limitations">
            Expected quality loss uses the generic Q10 deterioration model (illustrative parameters, not calibrated per commodity). Disruptions are Poisson with the rate above and exponential delays (mean 1.5 h). {results.some(x => x.fixedMissing) && 'Fixed trip cost is not entered, so transport cost excludes it. '}Financial loss = quantity × mean historical destination-market price × expected quality loss.
          </Notice>
        </div>
      )}
    </>
  )
}
