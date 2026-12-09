import { useEffect, useMemo, useState } from 'react'
import { Plus, Trash2, ShieldCheck } from 'lucide-react'
import { Badge, Card, DataTable, Field, Notice, PageHeader } from '../components/ui'
import { CITY_OPTIONS, fmt, getDefaultUnit, getJson, riskTone, useApi } from '../lib/api'

const STORAGE_KEY = 'supplyrisk.shipments'

function loadSaved() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persist(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    /* storage unavailable: shipments stay in memory for this session */
  }
}

const emptyForm = {
  commodity: '', origin: 'multan', destination: 'lahore', quantity: '',
  departure: '2025-06-15', vehicle: '', packaging: '', travelHours: '6',
}

export default function Shipments() {
  const commodityState = useApi('/api/commodities')
  const vehicleState = useApi('/api/vehicle-data')
  const packagingState = useApi('/api/packaging-data')

  const commodities = useMemo(() => commodityState.data?.commodities ?? [], [commodityState.data])
  const vehicles = vehicleState.data?.vehicles ?? []
  const packaging = packagingState.data?.packaging ?? []

  const [form, setForm] = useState(emptyForm)
  const [shipments, setShipments] = useState(loadSaved)
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState(null)

  useEffect(() => persist(shipments), [shipments])

  const unit = form.commodity ? getDefaultUnit(form.commodity) : 'KG'
  const compatiblePackaging = packaging.filter(
    p => !form.commodity || (p.compatible_commodities || '').split(';').includes(form.commodity),
  )

  const change = ev => {
    const { name, value } = ev.target
    setForm(prev => {
      const next = { ...prev, [name]: value }
      if (name === 'origin' && value === prev.destination) next.destination = value === 'multan' ? 'lahore' : 'multan'
      if (name === 'destination' && value === prev.origin) next.origin = value === 'multan' ? 'lahore' : 'multan'
      if (name === 'commodity') next.packaging = ''
      return next
    })
  }

  const submit = ev => {
    ev.preventDefault()
    const shipment = { ...form, id: `S${Date.now()}`, unit, created: new Date().toISOString().slice(0, 10), assessment: null }
    setShipments(prev => [shipment, ...prev])
    setForm(prev => ({ ...emptyForm, origin: prev.origin, destination: prev.destination }))
    setMessage({ tone: 'ok', text: 'Shipment saved in this browser. Use “Assess risk” to calculate its quality risk.' })
  }

  const assess = async shipment => {
    setBusyId(shipment.id)
    setMessage(null)
    try {
      const params = new URLSearchParams({
        commodity: shipment.commodity,
        city: shipment.origin,
        selected_date: shipment.departure,
        travel_time_hours: String(shipment.travelHours || 6),
      })
      const data = await getJson(`/api/quality-risk?${params}`)
      const assessment = {
        score: data.quality_risk_assessment.risk_score,
        level: data.quality_risk_assessment.risk_level,
        temperature: data.weather_conditions.average_temperature_c,
      }
      setShipments(prev => prev.map(s => (s.id === shipment.id ? { ...s, assessment } : s)))
    } catch (err) {
      setMessage({ tone: 'error', text: `Could not assess ${shipment.commodity}: ${err.message}` })
    } finally {
      setBusyId('')
    }
  }

  const remove = id => setShipments(prev => prev.filter(s => s.id !== id))
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1)

  const loadError = commodityState.error || vehicleState.error || packagingState.error

  return (
    <>
      <PageHeader
        title="Shipment Management"
        subtitle="Register planned shipments on the Multan–Lahore corridor and run a commodity quality-risk check for each one."
      />
      {loadError && <Notice tone="error" title="Could not load reference data">{loadError}</Notice>}

      <div className="stack">
        <Card title="New shipment">
          <form onSubmit={submit} className="stack">
            <div className="form-grid">
              <Field label="Commodity">
                <select className="select" name="commodity" value={form.commodity} onChange={change} required>
                  <option value="">Select commodity</option>
                  {commodities.map(c => <option key={c.commodity}>{c.commodity}</option>)}
                </select>
              </Field>
              <Field label="Origin">
                <select className="select" name="origin" value={form.origin} onChange={change}>
                  {CITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label="Destination">
                <select className="select" name="destination" value={form.destination} onChange={change}>
                  {CITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label={`Quantity (${unit})`}>
                <input className="input" type="number" name="quantity" min="0.01" step="any" value={form.quantity} onChange={change} required />
              </Field>
              <Field label="Departure date" hint="Weather data: 2023–2025">
                <input className="input" type="date" name="departure" min="2023-01-01" max="2025-12-31" value={form.departure} onChange={change} required />
              </Field>
              <Field label="Expected travel time (h)">
                <input className="input" type="number" name="travelHours" min="0.5" max="72" step="0.5" value={form.travelHours} onChange={change} required />
              </Field>
              <Field label="Vehicle">
                <select className="select" name="vehicle" value={form.vehicle} onChange={change}>
                  <option value="">Not specified</option>
                  {vehicles.map(v => <option key={v.vehicle_type}>{v.vehicle_type}</option>)}
                </select>
              </Field>
              <Field label="Packaging" hint="Filtered to the selected commodity">
                <select className="select" name="packaging" value={form.packaging} onChange={change}>
                  <option value="">Not specified</option>
                  {compatiblePackaging.map(p => <option key={p.packaging_id}>{p.packaging_type}</option>)}
                </select>
              </Field>
            </div>
            <div><button className="btn primary" type="submit"><Plus size={16} /> Save shipment</button></div>
          </form>
        </Card>

        {message && <Notice tone={message.tone}>{message.text}</Notice>}

        <Card title="Shipment register" subtitle={`${shipments.length} shipment${shipments.length === 1 ? '' : 's'} saved in this browser`}>
          <DataTable
            empty="No shipments yet. Create one above."
            columns={[
              { key: 'id', label: 'ID', render: s => s.id.slice(-6) },
              { key: 'commodity', label: 'Commodity', render: s => s.commodity },
              { key: 'route', label: 'Route', render: s => `${cap(s.origin)} → ${cap(s.destination)}` },
              { key: 'qty', label: 'Quantity', num: true, render: s => `${fmt(s.quantity, 0)} ${s.unit}` },
              { key: 'dep', label: 'Departure', render: s => s.departure },
              { key: 'veh', label: 'Vehicle', render: s => s.vehicle || <span className="missing">—</span> },
              {
                key: 'risk', label: 'Quality risk',
                render: s => s.assessment
                  ? <Badge tone={riskTone(s.assessment.level)}>{fmt(s.assessment.score, 1)} · {s.assessment.level}</Badge>
                  : <span className="missing">Not assessed</span>,
              },
              {
                key: 'act', label: '',
                render: s => (
                  <span style={{ display: 'inline-flex', gap: 6 }}>
                    <button className="btn sm" onClick={() => assess(s)} disabled={busyId === s.id}>
                      <ShieldCheck size={14} /> {busyId === s.id ? 'Assessing…' : 'Assess risk'}
                    </button>
                    <button className="btn sm" onClick={() => remove(s.id)} aria-label="Delete shipment"><Trash2 size={14} /></button>
                  </span>
                ),
              },
            ]}
            rows={shipments}
          />
          <p className="kpi-note mt">Shipments are stored only in this browser. Vehicle and packaging costs are not yet verified in the datasets, so no cost is shown here.</p>
        </Card>
      </div>
    </>
  )
}
