import { useMemo, useState } from 'react'
import { Thermometer, Droplets, Package } from 'lucide-react'
import { Badge, Card, Field, Loading, Meter, Notice, PageHeader, Rows, DataTable } from '../components/ui'
import Chart, { COLORS } from '../components/Chart'
import { CITY_OPTIONS, fmt, riskTone, useApi } from '../lib/api'
import { useQualityAll } from '../lib/quality'

const toneColor = { low: COLORS.green, mod: COLORS.amber, high: COLORS.red }

export default function QualityRisk() {
  const commodityState = useApi('/api/commodities')
  const commodities = useMemo(() => commodityState.data?.commodities ?? [], [commodityState.data])

  const [commodity, setCommodity] = useState('Milk')
  const [city, setCity] = useState('multan')
  const [date, setDate] = useState('2025-06-15')
  const [hours, setHours] = useState(6)

  const quality = useQualityAll(commodities, city, date, hours)
  const selected = quality.rows.find(row => row.commodity === commodity)
  const profile = commodities.find(item => item.commodity === commodity)

  const ranked = [...quality.rows].sort(
    (a, b) => a.quality_risk_assessment.risk_score - b.quality_risk_assessment.risk_score,
  )

  return (
    <>
      <PageHeader
        title="Commodity Quality Risk Assessment"
        subtitle="Screening score combining historical weather exposure, travel time and each commodity's sensitivity profile."
      />

      <Card title="Assessment inputs" subtitle="Weather is taken from the validated historical dataset (2023–2025).">
        <div className="form-grid">
          <Field label="Commodity">
            <select className="select" value={commodity} onChange={e => setCommodity(e.target.value)}>
              {commodities.map(item => (
                <option key={item.commodity}>{item.commodity}</option>
              ))}
            </select>
          </Field>
          <Field label="Weather city">
            <select className="select" value={city} onChange={e => setCity(e.target.value)}>
              {CITY_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input className="input" type="date" min="2023-01-01" max="2025-12-31" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
          </Field>
          <Field label="Travel time (hours)" hint="Between 0 and 72 hours">
            <input className="input" type="number" min="0.5" max="72" step="0.5" value={hours} onChange={e => setHours(Math.min(72, Math.max(0.5, Number(e.target.value) || 0.5)))} />
          </Field>
        </div>
      </Card>

      <div className="stack mt">
        {commodityState.error && <Notice tone="error" title="Could not load commodities">{commodityState.error}</Notice>}
        {quality.error && <Notice tone="error" title="Quality risk unavailable">{quality.error}</Notice>}
        {(commodityState.loading || (quality.loading && !selected)) && <Loading>Calculating quality risk…</Loading>}

        {selected && (
          <>
            <div className="grid g-main">
              <Card
                title={`${selected.commodity} — risk score`}
                right={<Badge tone={riskTone(selected.quality_risk_assessment.risk_level)}>{selected.quality_risk_assessment.risk_level} risk</Badge>}
              >
                <div className="gauge-num">
                  {fmt(selected.quality_risk_assessment.risk_score, 1)}<small> / 100</small>
                </div>
                <div className="mt">
                  <Meter value={selected.quality_risk_assessment.risk_score} tone={riskTone(selected.quality_risk_assessment.risk_level)} />
                </div>
                <p className="kpi-note mt">{selected.quality_risk_assessment.interpretation}</p>

                <div className="mt grid g3">
                  {[
                    ['Temperature', 'temperature', Thermometer],
                    ['Moisture', 'moisture', Droplets],
                    ['Handling', 'handling', Package],
                  ].map(([label, key, Icon]) => {
                    const score = selected.exposure_scores[`${key}_exposure`]
                    const tone = score >= 66 ? 'high' : score >= 33 ? 'mod' : 'low'
                    return (
                      <div key={key} className="route-card">
                        <div className="route-title"><Icon size={16} /> {label}</div>
                        <div className="kpi-value">{fmt(score, 1)}<small>% exposure</small></div>
                        <Meter value={score} tone={tone} />
                        <p className="kpi-note mt">Sensitivity: {selected.sensitivity_profile[key]}</p>
                      </div>
                    )
                  })}
                </div>
              </Card>

              <div className="stack">
                <Card title="Weather on selected date">
                  <Rows
                    items={[
                      ['City', selected.city.charAt(0).toUpperCase() + selected.city.slice(1)],
                      ['Average temperature', `${fmt(selected.weather_conditions.average_temperature_c, 1)} °C`],
                      ['Average humidity', `${fmt(selected.weather_conditions.average_humidity_percent, 1)} %`],
                      ['Total precipitation', `${fmt(selected.weather_conditions.total_precipitation_mm, 1)} mm`],
                      ['Travel time', `${selected.shipment_conditions.travel_time_hours} h`],
                    ]}
                  />
                </Card>
                {profile && (
                  <Card title="Commodity profile">
                    <Rows
                      items={[
                        ['Category', profile.category],
                        ['Storage', profile.storage_requirement],
                        ['Primary risk', profile.primary_risk],
                        ['Secondary risk', profile.secondary_risk],
                        ['Packaging', profile.packaging_requirement],
                      ]}
                    />
                  </Card>
                )}
              </div>
            </div>

            <Notice tone="warn" title="Model limitations">
              {selected.model_information.disclaimer} Parameter status: {selected.model_information.parameter_status}.
            </Notice>
          </>
        )}

        {ranked.length > 0 && (
          <>
            <Card title="Commodity comparison" subtitle="Same city, date and travel time for every commodity (lower is better)">
              <Chart
                height={Math.max(260, ranked.length * 30)}
                data={[{
                  type: 'bar',
                  orientation: 'h',
                  y: ranked.map(r => r.commodity),
                  x: ranked.map(r => r.quality_risk_assessment.risk_score),
                  marker: { color: ranked.map(r => toneColor[riskTone(r.quality_risk_assessment.risk_level)]) },
                  hovertemplate: '%{y}: %{x:.1f}/100<extra></extra>',
                }]}
                layout={{ margin: { l: 150, r: 16, t: 10, b: 46 }, xaxis: { range: [0, 100], title: { text: 'Risk score (0–100)' } }, yaxis: { automargin: true } }}
              />
            </Card>
            <Card title="Exposure breakdown" subtitle="Calculated by /api/quality-risk">
              <DataTable
                columns={[
                  { key: 'commodity', label: 'Commodity', render: r => r.commodity },
                  { key: 't', label: 'Temperature %', num: true, render: r => fmt(r.exposure_scores.temperature_exposure, 1) },
                  { key: 'm', label: 'Moisture %', num: true, render: r => fmt(r.exposure_scores.moisture_exposure, 1) },
                  { key: 'h', label: 'Handling %', num: true, render: r => fmt(r.exposure_scores.handling_exposure, 1) },
                  { key: 's', label: 'Score', num: true, render: r => fmt(r.quality_risk_assessment.risk_score, 1) },
                  { key: 'l', label: 'Level', render: r => <Badge tone={riskTone(r.quality_risk_assessment.risk_level)}>{r.quality_risk_assessment.risk_level}</Badge> },
                ]}
                rows={[...quality.rows].sort((a, b) => b.quality_risk_assessment.risk_score - a.quality_risk_assessment.risk_score)}
              />
            </Card>
          </>
        )}
      </div>
    </>
  )
}

