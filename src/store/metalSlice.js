import { createSlice } from '@reduxjs/toolkit'

const initialGold = 1900
const initialSilver = 25

const initialState = {
  gold: [],
  silver: [],
}

const clampArray = (arr, max = 120) => (arr.length > max ? arr.slice(arr.length - max) : arr)

const metalSlice = createSlice({
  name: 'metals',
  initialState,
  reducers: {
    addReading(state, action) {
      const { timestamp, gold, silver } = action.payload
      state.gold.push({ t: timestamp, v: gold })
      state.silver.push({ t: timestamp, v: silver })
      state.gold = clampArray(state.gold)
      state.silver = clampArray(state.silver)
    },
    clear(state) {
      state.gold = []
      state.silver = []
    },
  },
})

export const { addReading, clear } = metalSlice.actions
export default metalSlice.reducer
