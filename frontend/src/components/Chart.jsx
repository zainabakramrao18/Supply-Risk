import createPlotlyComponent from 'react-plotly.js/factory'
import Plotly from 'plotly.js-dist-min'

const Plot = createPlotlyComponent(Plotly)

export const COLORS = {
  navy: '#1b3a63',
  teal: '#12a3b0',
  tealDark: '#0b8a96',
  amber: '#e0a21c',
  red: '#c8443a',
  green: '#2e9e6b',
  grid: '#e8edf3',
}

export default function Chart({ data, layout = {}, height = 300 }) {
  const { xaxis, yaxis, ...rest } = layout

  return (
    <Plot
      data={data}
      layout={{
        autosize: true,
        height,
        margin: { l: 52, r: 16, t: 10, b: 46 },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(0,0,0,0)',
        font: { family: 'Inter, system-ui, sans-serif', size: 12, color: '#5b6b7f' },
        showlegend: false,
        bargap: 0.04,
        xaxis: { gridcolor: COLORS.grid, zeroline: false, automargin: true, ...xaxis },
        yaxis: { gridcolor: COLORS.grid, zeroline: false, automargin: true, ...yaxis },
        ...rest,
      }}
      config={{ displayModeBar: false, responsive: true }}
      useResizeHandler
      style={{ width: '100%' }}
    />
  )
}

export function histogram(values, { color = COLORS.teal, nbins = 40 } = {}) {
  return {
    type: 'histogram',
    x: values,
    nbinsx: nbins,
    marker: { color, line: { color: '#fff', width: 0.5 } },
    hovertemplate: '%{x}<br>%{y} simulations<extra></extra>',
  }
}

export function vline(x, label, color = COLORS.red) {
  return {
    type: 'line',
    x0: x,
    x1: x,
    y0: 0,
    y1: 1,
    yref: 'paper',
    line: { color, width: 1.5, dash: 'dash' },
    label,
  }
}
