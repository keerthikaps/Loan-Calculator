import React, { useMemo, useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import axios from 'axios'
import { fetchMetalHistoryFromNasdaq } from '../../api/fetchMetals'
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  TimeScale,
  Title,
  Tooltip,
  Legend,
  BarElement,
  BarController,
  LineController,
} from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'

ChartJS.register(
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  TimeScale,
  BarElement,
  BarController,
  LineController,
  Title,
  Tooltip,
  Legend
)

const OUNCE_TO_GRAM = 31.1034768

function dayStartUtc(ts) {
  const d = new Date(ts)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

function aggByDay(series) {
  if (!Array.isArray(series)) return new Map()
  const map = new Map()
  for (const p of series) {
    if (!p || p.v == null) continue
    const k = dayStartUtc(p.t)
    const entry = map.get(k) || { sum: 0, count: 0 }
    entry.sum += +p.v
    entry.count += 1
    map.set(k, entry)
  }
  const out = new Map()
  for (const [k, v] of map.entries()) {
    out.set(k, v.sum / v.count)
  }
  return out
}

function getDefaultDates(tf) {
  const end = new Date()
  const start = new Date()
  const days = tf === 'weekly' ? 7 : tf === 'monthly' ? 30 : 1
  start.setDate(end.getDate() - (days - 1))
  
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
    days,
  }
}

function formatUtcDateLabel(timestamp) {
  const d = new Date(timestamp)
  return d.toLocaleDateString(undefined, { timeZone: 'UTC', month: 'short', day: 'numeric' })
}

export default function MetalChart({ currency = 'INR', exchangeRate = 1, single = null }) {
  const gold = useSelector((s) => s.metals?.gold || [])
  const silver = useSelector((s) => s.metals?.silver || [])
  
  const timeframe = 'live'
  const chartStyle = 'line'
  const [fetched, setFetched] = useState({ gold: null, silver: null })
  const [showCalculator, setShowCalculator] = useState(false)
  const [goldWeight, setGoldWeight] = useState(10)
  const [purity, setPurity] = useState(99.9)
  const [ltv, setLtv] = useState(0.75)
  const [calculatorMetal, setCalculatorMetal] = useState('gold')

  const API_URL = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_METALS_API) ? import.meta.env.VITE_METALS_API : ''
  const API_KEY = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_METALS_API_KEY) ? import.meta.env.VITE_METALS_API_KEY : ''

  useEffect(() => {
    const nasdaqKey = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_NASDAQ_API_KEY) ? import.meta.env.VITE_NASDAQ_API_KEY : API_KEY
    const controller = new AbortController()

    function parseToSeries(data) {
      if (!data) return null
      if (Array.isArray(data)) {
        const out = data.map((r) => {
          if (!r) return null
          if (typeof r === 'object') {
            const date = r.t || r.date || r.time || r.datetime || r.timestamp
            const value = r.v || r.price || r.value || r.close || r.p
            if (date && value != null) return { t: new Date(date).getTime(), v: +value }
          }
          if (Array.isArray(r) && r.length >= 2) {
            return { t: new Date(r[0]).getTime(), v: +r[1] }
          }
          return null
        }).filter(Boolean)
        return out.length ? out.sort((a, b) => a.t - b.t) : null
      }
      return null
    }

    async function fetchAll() {
      // Force request days based directly on timeframe
      const reqDays = timeframe === 'weekly' ? 7 : timeframe === 'monthly' ? 30 : 1
      let g = null
      let s = null

      if (nasdaqKey) {
        g = await fetchMetalHistoryFromNasdaq('gold', reqDays, nasdaqKey, controller.signal)
        s = await fetchMetalHistoryFromNasdaq('silver', reqDays, nasdaqKey, controller.signal)
      } else {
        try {
          const { fetchMetalHistoryFromYahoo } = await import('../../api/fetchMetals')
          g = await fetchMetalHistoryFromYahoo('gold', reqDays, controller.signal)
          s = await fetchMetalHistoryFromYahoo('silver', reqDays, controller.signal)
        } catch (e) {
          // ignore dynamic import errors
        }
      }
      setFetched({ gold: g, silver: s })
    }

    fetchAll()

    return () => controller.abort()
  }, [API_URL, API_KEY, timeframe, currency])

  const { labels, goldData, silverData, goldPerGramData, silverPerGramData } = useMemo(() => {
    if (timeframe !== 'live') {
      const goldSource = fetched.gold || gold
      const silverSource = fetched.silver || silver
      
      const gAggDay = aggByDay(goldSource)
      const sAggDay = aggByDay(silverSource)
      const dayMs = 24 * 60 * 60 * 1000

      // Compute total days directly from target timeframe to avoid truncation
      const totalDays = timeframe === 'weekly' ? 7 : timeframe === 'monthly' ? 30 : 1
      const now = new Date()
      const endMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
      const startMs = endMs - (totalDays - 1) * dayMs

      // Generate all consecutive days
      const days = Array.from({ length: totalDays }, (_, i) => startMs + i * dayMs)

      const labels = days.map((k) => formatUtcDateLabel(k))
      const goldData = days.map((k) => (gAggDay.has(k) ? +(gAggDay.get(k).toFixed(4)) : null))
      const silverData = days.map((k) => (sAggDay.has(k) ? +(sAggDay.get(k).toFixed(4)) : null))
      const goldPerGramData = goldData.map((v) => (v == null ? null : +(v / OUNCE_TO_GRAM).toFixed(4)))
      const silverPerGramData = silverData.map((v) => (v == null ? null : +(v / OUNCE_TO_GRAM).toFixed(4)))

      return { labels, goldData, silverData, goldPerGramData, silverPerGramData }
    }

    // Live mode fallback
    const liveGoldSource = (fetched.gold && fetched.gold.length) ? fetched.gold : gold
    const liveSilverSource = (fetched.silver && fetched.silver.length) ? fetched.silver : silver
    const activeSource = single === 'silver' ? liveSilverSource : liveGoldSource
    const labels = activeSource.length ? activeSource.map((p) => new Date(p.t).toLocaleTimeString()) : []
    const goldDataLive = single === 'silver' ? [] : liveGoldSource.map((p) => p.v)
    const silverDataLive = single === 'gold' ? [] : liveSilverSource.map((p) => p.v)
    const goldPerGramDataLive = goldDataLive.map((v) => (v == null ? null : +(v / OUNCE_TO_GRAM).toFixed(4)))
    const silverPerGramDataLive = silverDataLive.map((v) => (v == null ? null : +(v / OUNCE_TO_GRAM).toFixed(4)))

    return { labels, goldData: goldDataLive, silverData: silverDataLive, goldPerGramData: goldPerGramDataLive, silverPerGramData: silverPerGramDataLive }
  }, [gold, silver, timeframe, fetched, single])

  const formatter = useMemo(() => {
    if (currency === 'INR') return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 })
  }, [currency])

  const DISPLAY_UNIT = '10g'
  const unitSuffix = DISPLAY_UNIT === '10g' ? '/10g' : '/g'
  const goldLabel = `Gold (${currency}${unitSuffix})`
  const silverLabel = `Silver (${currency}${unitSuffix})`
  const displayMultiplier = DISPLAY_UNIT === '10g' ? 10 : 1

  const data = useMemo(() => {
    const applyRate = (arr) => (currency === 'INR' ? arr.map((v) => (v == null ? null : +(v * displayMultiplier * exchangeRate).toFixed(2))) : arr.map((v) => (v == null ? null : +(v * displayMultiplier).toFixed(4))))
    const datasets = []
    const goldArr = goldPerGramData.length ? goldPerGramData : goldData
    const silverArr = silverPerGramData.length ? silverPerGramData : silverData

    const isBar = chartStyle === 'bar'

    if (single !== 'silver') {
      datasets.push({
        label: goldLabel,
        data: applyRate(goldArr),
        borderColor: '#2e8b2e',
        backgroundColor: isBar ? 'rgba(46, 139, 46, 0.75)' : 'rgba(46,139,46,0.18)',
        borderRadius: isBar ? 4 : 0,
        yAxisID: 'y',
      })
    }

    if (single !== 'gold') {
      datasets.push({
        label: silverLabel,
        data: applyRate(silverArr),
        borderColor: '#7f8c8d',
        backgroundColor: isBar ? 'rgba(127, 140, 141, 0.75)' : 'rgba(127,140,141,0.18)',
        borderRadius: isBar ? 4 : 0,
        yAxisID: single === null ? 'y1' : 'y',
      })
    }

    return { labels, datasets }
  }, [labels, goldData, silverData, goldPerGramData, silverPerGramData, exchangeRate, currency, single, chartStyle, displayMultiplier, goldLabel, silverLabel])

  const options = useMemo(() => ({
    responsive: true,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label(ctx) {
            const v = ctx.raw
            if (v == null) return ctx.dataset.label + ': N/A'
            return ctx.dataset.label + ': ' + formatter.format(v)
          },
        },
      },
    },
    scales: {
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        title: { display: single !== 'silver', text: goldLabel },
        ticks: { callback: (val) => formatter.format(Number(val)) },
      },
      ...(single === null && {
        y1: {
          type: 'linear',
          display: true,
          position: 'right',
          title: { display: true, text: silverLabel },
          ticks: { callback: (val) => formatter.format(Number(val)) },
          grid: { drawOnChartArea: false },
        },
      }),
      x: { grid: { display: false } },
    },
  }), [formatter, single, goldLabel, silverLabel])

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '16px', position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 8 }}>
        <button type="button" onClick={() => { setCalculatorMetal('gold'); setShowCalculator(true) }} style={{ padding: '6px 10px', background: '#2e8b2e', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Gold Loan</button>
        <button type="button" onClick={() => { setCalculatorMetal('silver'); setShowCalculator(true) }} style={{ padding: '6px 10px', background: '#7f8c8d', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Silver Loan</button>
      </div>

      {showCalculator && (
        <>
          <div onClick={() => setShowCalculator(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.32)', zIndex: 998 }} />
          <aside role="dialog" aria-modal="true" style={{ position: 'fixed', right: 0, top: 0, height: '100vh', width: 360, maxWidth: '100%', background: '#fff', boxShadow: '-12px 0 32px rgba(12,20,30,0.12)', padding: 18, zIndex: 999, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>{calculatorMetal === 'gold' ? 'Gold' : 'Silver'} Loan Calculator</h3>
              <button type="button" onClick={() => setShowCalculator(false)} aria-label="Close calculator" style={{ border: 'none', background: '#f2f2f2', width: 32, height: 32, borderRadius: 6, cursor: 'pointer' }}>✕</button>
            </div>
            <p style={{ marginTop: 0, marginBottom: 12, color: '#444' }}>Estimate loan amount from the latest market price.</p>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>Weight (g)</label>
              <input type="number" value={goldWeight} onChange={(e) => setGoldWeight(Number(e.target.value || 0))} style={{ width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: 6 }} />
            </div>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>Purity (%)</label>
              <input type="number" value={purity} onChange={(e) => setPurity(Number(e.target.value || 0))} style={{ width: '100%', padding: '8px 10px', border: '1px solid #ddd', borderRadius: 6 }} />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>LTV (%)</label>
              <input type="range" min="10" max="90" value={ltv * 100} onChange={(e) => setLtv(Number(e.target.value) / 100)} style={{ width: '100%' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}><small>Selected LTV</small><strong>{Math.round(ltv * 100)}%</strong></div>
            </div>
            <div style={{ borderTop: '1px solid #f5f5f5', paddingTop: 12 }}>
              {(() => {
                const { pricePerGramFromOunce, computeCollateral, computeLoanable, loanStatus } = await import('../../utils/loanCalculator')
                const latestSrc = calculatorMetal === 'gold' ? ((fetched.gold && fetched.gold.length) ? fetched.gold : gold) : ((fetched.silver && fetched.silver.length) ? fetched.silver : silver)
                const latest = latestSrc && latestSrc.length ? latestSrc[latestSrc.length - 1] : null
                const latestOunce = latest ? latest.v : null
                const pricePerGramDisplay = pricePerGramFromOunce(latestOunce, exchangeRate, currency)
                const collateral = computeCollateral(goldWeight, purity, pricePerGramDisplay)
                const loanable = computeLoanable(collateral, ltv)
                if (calculatorMetal === 'gold') {
                  const karats = [18, 22, 24]
                  const perGram = karats.map((k) => (pricePerGramDisplay ? pricePerGramDisplay * (k / 24) : null))
                  const per8g = perGram.map((v) => (v == null ? null : v * 8))
                  const status = loanStatus(loanable, 'gold')
                  return (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <small style={{ color: '#666' }}>Market price / g (24k equiv)</small>
                        <strong>{pricePerGramDisplay ? formatter.format(pricePerGramDisplay) : 'N/A'}</strong>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
                        {karats.map((k, i) => (
                          <div key={k} style={{ border: '1px solid #f0f0f0', padding: 10, borderRadius: 6, textAlign: 'center' }}>
                            <div style={{ fontSize: 12, color: '#666' }}>{k}k</div>
                            <div style={{ marginTop: 6 }}><strong>{perGram[i] ? formatter.format(perGram[i]) : 'N/A'}</strong></div>
                            <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>1 g</div>
                            <div style={{ marginTop: 10 }}><strong>{per8g[i] ? formatter.format(per8g[i]) : 'N/A'}</strong></div>
                            <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>8 g</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ borderTop: '1px solid #f5f5f5', paddingTop: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><small style={{ color: '#666' }}>Collateral value</small><strong>{collateral ? formatter.format(collateral) : 'N/A'}</strong></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <small style={{ color: '#666' }}>Estimated loan</small>
                          <div style={{ textAlign: 'right' }}>
                            <strong style={{ color: loanable ? (status.color === '#155724' ? '#2e8b2e' : status.color === '#856404' ? '#856404' : '#d9534f') : '#666' }}>{loanable ? formatter.format(loanable) : 'N/A'}</strong>
                            {loanable ? <div style={{ fontSize: 12, color: status.color, marginTop: 6 }}>{status.text}</div> : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }

                // silver
                const per1g = pricePerGramDisplay
                const per1kg = per1g == null ? null : per1g * 1000
                const status = loanStatus(loanable, 'silver')
                return (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><small style={{ color: '#666' }}>Price / g</small><strong>{per1g ? formatter.format(per1g) : 'N/A'}</strong></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><small style={{ color: '#666' }}>Price / kg</small><strong>{per1kg ? formatter.format(per1kg) : 'N/A'}</strong></div>
                    <div style={{ borderTop: '1px solid #f5f5f5', paddingTop: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><small style={{ color: '#666' }}>Collateral value</small><strong>{collateral ? formatter.format(collateral) : 'N/A'}</strong></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <small style={{ color: '#666' }}>Estimated loan</small>
                        <div style={{ textAlign: 'right' }}>
                          <strong style={{ color: loanable ? (status.color === '#155724' ? '#2e8b2e' : status.color === '#856404' ? '#856404' : '#d9534f') : '#666' }}>{loanable ? formatter.format(loanable) : 'N/A'}</strong>
                          {loanable ? <div style={{ fontSize: 12, color: status.color, marginTop: 6 }}>{status.text}</div> : null}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })()}
            </div>
          </aside>
        </>
      )}

      {chartStyle === 'bar' ? (
        <Bar key={`bar-${labels.length}-${timeframe}`} data={data} options={options} />
      ) : (
        <Line key={`line-${labels.length}-${timeframe}`} data={data} options={options} />
      )}
    </div>
  )
}