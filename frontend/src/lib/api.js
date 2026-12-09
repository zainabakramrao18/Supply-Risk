import { useEffect, useState } from 'react'

// All requests use relative URLs so they work behind the Vercel rewrite
// and the Vite dev proxy alike.
const cache = new Map()

export async function getJson(url, { signal } = {}) {
  const response = await fetch(url, { signal })
  let body = null
  try {
    body = await response.json()
  } catch {
    body = null
  }
  if (!response.ok) {
    throw new Error(
      (body && body.detail) || `Request failed (${response.status})`
    )
  }
  return body
}

// Fetches once per URL and shares the result between pages.
export function useApi(url) {
  const [state, setState] = useState(() => ({
    data: cache.get(url) ?? null,
    loading: !cache.has(url),
    error: '',
  }))

  useEffect(() => {
    if (!url) return undefined
    if (cache.has(url)) {
      setState({ data: cache.get(url), loading: false, error: '' })
      return undefined
    }
    const controller = new AbortController()
    setState({ data: null, loading: true, error: '' })
    getJson(url, { signal: controller.signal })
      .then(data => {
        cache.set(url, data)
        setState({ data, loading: false, error: '' })
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setState({ data: null, loading: false, error: err.message })
        }
      })
    return () => controller.abort()
  }, [url])

  return state
}

export function fmt(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export const pkr = value =>
  value === null || value === undefined || Number.isNaN(Number(value))
    ? '—'
    : `PKR ${fmt(value, 0)}`

export const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b)
  if (!sorted.length) return null
  const index = Math.min(sorted.length - 1, Math.floor(p * sorted.length))
  return sorted[index]
}

export const riskTone = level =>
  level === 'High' ? 'high' : level === 'Moderate' ? 'mod' : 'low'

export function getDefaultUnit(commodity) {
  if (commodity === 'Eggs') return 'Dozen'
  if (commodity === 'Milk' || commodity === 'Oil (cooking)') return 'L'
  return 'KG'
}

export const CITY_OPTIONS = [
  { value: 'multan', label: 'Multan' },
  { value: 'lahore', label: 'Lahore' },
]
