// Mathematical helpers ported unchanged from the original Simulation Lab.
// Transportation: Poisson disruptions with exponential delays (mean 1.5 h).
// Deterioration: Q10 temperature model from models/deterioration.py.

export const MEAN_DELAY = 1.5
export const DEFAULT_DISRUPTION_RATE = 0.08

export function gammaCDF(x, shape, scale) {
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

export function delayCDF(x, meanEvents, scale) {
  if (x < 0) return 0
  let probability = Math.exp(-meanEvents)
  let total = probability
  for (let n = 1; n <= 100; n++) {
    probability *= meanEvents / n
    total += probability * gammaCDF(x, n, scale)
  }
  return Math.min(1, total)
}

export function getDelayPercentile(meanEvents, scale, percentile = 0.95) {
  const probabilityOfZero = Math.exp(-meanEvents)
  if (probabilityOfZero >= percentile) return 0

  const meanDelay = meanEvents * scale
  const standardDeviation = Math.sqrt(2 * meanEvents * scale ** 2)

  let low = 0
  let high = meanDelay + 10 * standardDeviation + 10

  for (let i = 0; i < 80; i++) {
    const middle = (low + high) / 2
    if (delayCDF(middle, meanEvents, scale) < percentile) low = middle
    else high = middle
  }
  return (low + high) / 2
}

export function calculateSimulation(temperature, travelTime, disruptionRate) {
  const expectedDisruptions = disruptionRate * travelTime
  const disruptionProbability = 1 - Math.exp(-expectedDisruptions)
  const expectedDelay = expectedDisruptions * MEAN_DELAY
  const expectedTravelTime = travelTime + expectedDelay
  const percentileDelay = getDelayPercentile(expectedDisruptions, MEAN_DELAY)

  return {
    expectedDisruptions,
    disruptionProbability,
    expectedDelay,
    expectedTravelTime,
    percentileTravelTime: travelTime + percentileDelay,
    temperature,
  }
}

export function poissonPmf(mean, maxK = 8) {
  const values = []
  let p = Math.exp(-mean)
  for (let k = 0; k <= maxK; k++) {
    values.push(p)
    p *= mean / (k + 1)
  }
  return values
}

// Same equation as models/deterioration.py (illustrative parameters).
export const DETERIORATION = { baseRate: 0.015, referenceTemp: 20, q10: 2 }

export function deteriorationRate(temperature) {
  const { baseRate, referenceTemp, q10 } = DETERIORATION
  return baseRate * q10 ** ((temperature - referenceTemp) / 10)
}

export function qualityLossPercent(temperature, hours) {
  const remaining = 100 * Math.exp(-deteriorationRate(temperature) * hours)
  return 100 - remaining
}
