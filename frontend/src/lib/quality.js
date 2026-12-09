import { useEffect, useState } from 'react'
import { getJson } from './api'

// Calls the existing /api/quality-risk endpoint once per commodity.
export function useQualityAll(commodities, city, date, hours) {
  const [state, setState] = useState({ rows: [], loading: false, error: '' })

  useEffect(() => {
    if (!commodities.length || !city || !date) return undefined
    const controller = new AbortController()
    setState(prev => ({ ...prev, loading: true, error: '' }))

    Promise.allSettled(
      commodities.map(item => {
        const params = new URLSearchParams({
          commodity: item.commodity,
          city,
          selected_date: date,
          travel_time_hours: String(hours),
        })
        return getJson(`/api/quality-risk?${params}`, { signal: controller.signal })
      }),
    ).then(results => {
      if (controller.signal.aborted) return
      const rows = []
      let error = ''
      results.forEach(result => {
        if (result.status === 'fulfilled') rows.push(result.value)
        else if (!error) error = result.reason?.message || 'Quality-risk request failed.'
      })
      setState({ rows, loading: false, error: rows.length ? '' : error })
    })

    return () => controller.abort()
  }, [commodities, city, date, hours])

  return state
}
