import axios from 'axios'

const LBMA_DATASET_FOR = {
  gold: 'LBMA/GOLD',
  silver: 'LBMA/SILVER',
}

function fmtDate(d) {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

// Fetch LBMA dataset from Nasdaq Data Link (Quandl) and return array of { t: ms, v: number }
export async function fetchMetalHistoryFromNasdaq(metal = 'gold', days = 90, apiKey = '', signal) {
  const dataset = LBMA_DATASET_FOR[metal]
  if (!dataset) return null
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - (days - 1))
  const start_date = fmtDate(start)
  const end_date = fmtDate(end)

  const url = `https://data.nasdaq.com/api/v3/datasets/${dataset}/data.json`
  try {
    const res = await axios.get(url, { params: { start_date, end_date, api_key: apiKey }, signal })
    if (!res.data || !res.data.dataset_data || !Array.isArray(res.data.dataset_data.data)) return null
    const rows = res.data.dataset_data.data
    // rows: [date, USD AM, USD PM, ...] -- take average of available AM/PM
    const out = rows.map((row) => {
      const dateStr = row[0]
      const am = row[1]
      const pm = row[2]
      const vals = [am, pm].filter((v) => v !== null && v !== undefined)
      if (vals.length === 0) return null
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length
      return { t: new Date(dateStr).getTime(), v: +avg }
    }).filter(Boolean)
    // sort ascending
    out.sort((a, b) => a.t - b.t)
    return out
  } catch (e) {
    if (axios.isCancel && axios.isCancel(e)) return null
    return null
  }
}

// Fetch historical daily data from Yahoo Finance (no API key). Symbols: gold -> GC=F, silver -> SI=F
export async function fetchMetalHistoryFromYahoo(metal = 'gold', days = 90, signal) {
  const symbol = metal === 'gold' ? 'GC=F' : 'SI=F'
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - (days - 1))
  const period1 = Math.floor(start.getTime() / 1000)
  const period2 = Math.floor(end.getTime() / 1000)
  const url = `https://query1.finance.yahoo.com/v7/finance/download/${encodeURIComponent(symbol)}`
  try {
    const res = await axios.get(url, { params: { period1, period2, interval: '1d', events: 'history' }, responseType: 'text', signal })
    if (!res || !res.data) return null
    const csv = res.data
    const lines = csv.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.length <= 1) return null
    const out = []
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(',')
      // Date,Open,High,Low,Close,Adj Close,Volume
      const date = cols[0]
      const close = cols[4]
      if (!date || !close || close === 'null' || close === 'N/A') continue
      out.push({ t: new Date(date).getTime(), v: +close })
    }
    out.sort((a, b) => a.t - b.t)
    return out
  } catch (e) {
    return null
  }
}

export default {
  fetchMetalHistoryFromNasdaq,
}
