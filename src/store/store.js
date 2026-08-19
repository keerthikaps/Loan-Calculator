import { configureStore } from '@reduxjs/toolkit'
import metalsReducer from './metalSlice'

export const store = configureStore({
  reducer: {
    metals: metalsReducer,
  },
})

export default store
