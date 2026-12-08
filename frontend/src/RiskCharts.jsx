
import Plot from 'react-plotly.js'

const chartLayout = {
  autosize: true,
  paper_bgcolor: '#FFFFFF',
  plot_bgcolor: '#FFFFFF',
  font: {
    family: 'Inter, sans-serif',
    color: '#82909B',
    size: 11,
  },
  margin: { t: 25, r: 20, b: 45, l: 45 },
  xaxis: {
    gridcolor: '#EDF0F1',
    zeroline: false,
  },
  yaxis: {
    gridcolor: '#EDF0F1',
    zeroline: false,
  },
  showlegend: false,
}

const config = {
  responsive: true,
  displayModeBar: false,
}

function ChartCard({ title, subtitle, children }) {
  return (
    <div className="chart-card">
      <div className="chart-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
        <span className="chart-label">SIMULATION</span>
      </div>
      {children}
    </div>
  )
}

export default function RiskCharts() {
  // Temporary illustrative chart data.
  // We will replace these arrays with actual CSV data from FastAPI.

  const travelTimes = Array.from({ length: 300 }, (_, i) => {
    const x = i / 299
    return 4.5 + x * 7 + Math.sin(i * 2.1) * 1.2
  })

  const qualityValues = Array.from({ length: 300 }, (_, i) => {
    const x = i / 299
    return 72 + x * 26 + Math.sin(i * 1.7) * 4
  })

  const financialLosses = Array.from({ length: 300 }, (_, i) => {
    const x = i / 299
    return Math.abs(Math.sin(i * 1.4) * 6000 + Math.cos(i * 0.4) * 1800)
  })

  return (
    <div className="charts-grid">

      <ChartCard
        title="Travel Time Distribution"
        subtitle="Simulated shipment duration"
      >
        <Plot
          data={[
            {
              x: travelTimes,
              type: 'histogram',
              nbinsx: 25,
              marker: { color: '#5B938B' },
              opacity: 0.85,
            },
          ]}
          layout={{
            ...chartLayout,
            xaxis: {
              ...chartLayout.xaxis,
              title: 'Travel time (hours)',
            },
            yaxis: {
              ...chartLayout.yaxis,
              title: 'Frequency',
            },
          }}
          config={config}
          useResizeHandler
          style={{ width: '100%', height: '280px' }}
        />
      </ChartCard>

      <ChartCard
        title="Remaining Product Quality"
        subtitle="Simulated quality retention"
      >
        <Plot
          data={[
            {
              x: qualityValues,
              type: 'histogram',
              nbinsx: 25,
              marker: { color: '#C6A15B' },
              opacity: 0.85,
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
              title: 'Frequency',
            },
          }}
          config={config}
          useResizeHandler
          style={{ width: '100%', height: '280px' }}
        />
      </ChartCard>

      <ChartCard
        title="Financial Loss Distribution"
        subtitle="Estimated shipment value loss"
      >
        <Plot
          data={[
            {
              x: financialLosses,
              type: 'histogram',
              nbinsx: 25,
              marker: { color: '#8A9BAA' },
              opacity: 0.85,
            },
          ]}
          layout={{
            ...chartLayout,
            xaxis: {
              ...chartLayout.xaxis,
              title: 'Estimated loss (PKR)',
            },
            yaxis: {
              ...chartLayout.yaxis,
              title: 'Frequency',
            },
          }}
          config={config}
          useResizeHandler
          style={{ width: '100%', height: '280px' }}
        />
      </ChartCard>

    </div>
  )
}
