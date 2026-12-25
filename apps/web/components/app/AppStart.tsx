'use client'

import { useEffect } from 'react'
import { startApp } from './device'

export default function AppStart() {
  useEffect(startApp, [])
  return null
}
