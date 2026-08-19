import React, { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import MetalChart from '../molecules/MetalChart'
import { addReading } from '../../store/metalSlice'
import store from '../../store/store'

function randomWalk(prev, scale = 1) {
  const change = (Math.random() - 0.5) * scale
  return Math.max(0, +(prev + change).toFixed(4))
}

export default function MetalDashboard() {
  const dispatch = useDispatch()
  const goldSeries = useSelector((s) => s.metals.gold)
  const silverSeries = useSelector((s) => s.metals.silver)

  const [running, setRunning] = useState(true)
  const timerRef = useRef(null)
  const currency = 'INR'
  const inrRate = 83
  const [selectedMetal, setSelectedMetal] = useState(null) // 'gold' | 'silver' | null

  useEffect(() => {
    // Seed initial values if empty
    if (goldSeries.length === 0 && silverSeries.length === 0) {
      const now = Date.now()
      dispatch(addReading({ timestamp: now - 4000 * 3, gold: 1900, silver: 25 }))
      dispatch(addReading({ timestamp: now - 4000 * 2, gold: 1901, silver: 25.1 }))
      dispatch(addReading({ timestamp: now - 4000 * 1, gold: 1900.5, silver: 24.9 }))
    }
  }, [])

  useEffect(() => {
    function step() {
      const now = Date.now()
      const state = store.getState()
      const g = state.metals.gold
      const s = state.metals.silver
      const lastGold = g.length ? g[g.length - 1].v : 1900
      const lastSilver = s.length ? s[s.length - 1].v : 25
      const newGold = randomWalk(lastGold, 4)
      const newSilver = randomWalk(lastSilver, 0.2)
      dispatch(addReading({ timestamp: now, gold: newGold, silver: newSilver }))
    }

    if (running) {
      // ensure we don't have multiple intervals
      if (timerRef.current) clearInterval(timerRef.current)
      step()
      timerRef.current = setInterval(step, 4000)
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [running])

  return (
    <div className="p-4">
      <h2 className="text-center">Gold & Silver</h2>

      <div className="flex justify-center gap-3 mb-3">
        <button
          onClick={() => setSelectedMetal(selectedMetal === 'gold' ? null : 'gold')}
          className={`${selectedMetal === 'gold' ? 'bg-amber-50' : 'bg-white'} px-3 py-2 border border-gray-200 rounded-md`}
        >
          Gold
        </button>
        <button
          onClick={() => setSelectedMetal(selectedMetal === 'silver' ? null : 'silver')}
          className={`${selectedMetal === 'silver' ? 'bg-blue-50' : 'bg-white'} px-3 py-2 border border-gray-200 rounded-md`}
        >
          Silver
        </button>
      </div>

      <div className="flex gap-4 items-start">
        <div className="flex-[2]">
          <MetalChart currency={currency} exchangeRate={inrRate} single={selectedMetal} />
        </div>
      </div>
    </div>
  )
}
