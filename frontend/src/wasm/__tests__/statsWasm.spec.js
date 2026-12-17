import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, it, expect, vi } from 'vitest'
import {
  analyzeClassDistribution,
  preloadStatsWasm,
  resetWasmInstance,
  runAttendanceForecast,
} from '../statsWasm'

const __dirname = dirname(fileURLToPath(import.meta.url))
const wasmBytes = readFileSync(resolve(__dirname, '../stats.wasm'))

afterEach(async () => {
  vi.restoreAllMocks()
  await preloadStatsWasm(wasmBytes)
})

describe('statsWasm (WebAssembly)', () => {
  it('validiert das kompilierte stats.wasm-Binary erfolgreich', () => {
    expect(WebAssembly.validate(wasmBytes)).toBe(true)
  })

  it('berechnet Klassenverteilung und Gini-Score über WebAssembly', async () => {
    const balanced = await analyzeClassDistribution([2, 4, 2, 4])
    expect(balanced.engine).toBe('wasm')
    expect(balanced.classCount).toBe(4)
    expect(balanced.total).toBe(12)
    expect(balanced.mean).toBe(3)
    expect(balanced.stdDev).toBe(1)
    expect(balanced.min).toBe(2)
    expect(balanced.max).toBe(4)
    expect(balanced.giniPercent).toBe(16.7)
    expect(balanced.balanceScore).toBe(83.3)

    const empty = await analyzeClassDistribution([])
    expect(empty.engine).toBe('wasm')
    expect(empty.mean).toBe(0)
    expect(empty.balanceScore).toBe(100)
  })

  it('führt eine deterministische Monte-Carlo-Prognose über WebAssembly aus', async () => {
    const runA = await runAttendanceForecast({
      totalStudents: 18,
      notPresent: 4,
      schoolDays: 20,
      runs: 500,
      seed: 202612,
    })
    const runB = await runAttendanceForecast({
      totalStudents: 18,
      notPresent: 4,
      schoolDays: 20,
      runs: 500,
      seed: 202612,
    })

    expect(runA.engine).toBe('wasm')
    expect(runA.totalSimulatedDays).toBe(10000)
    expect(runA.attendanceRate).toBe(77.8)
    expect(runA.absenceRate).toBe(22.2)
    expect(runA.p95PeakAbsent).toBeGreaterThanOrEqual(runA.expectedDailyAbsent)
    expect(runA.maxObservedAbsent).toBeGreaterThanOrEqual(runA.p95PeakAbsent)
    expect(runA.p95PeakAbsent).toBe(runB.p95PeakAbsent)
    expect(runA.criticalPeriodProbability).toBeGreaterThanOrEqual(runA.criticalDayProbability)

    const zeroStudents = await runAttendanceForecast({ totalStudents: 0, notPresent: 0 })
    expect(zeroStudents.attendanceRate).toBe(0)
    expect(zeroStudents.p95PeakAbsent).toBe(0)
  })

  it('fällt sauber auf JavaScript zurück, wenn WebAssembly nicht geladen werden kann', async () => {
    resetWasmInstance()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const dist = await analyzeClassDistribution([3, 3, 6])
    expect(dist.engine).toBe('js')
    expect(dist.mean).toBe(4)

    const forecast = await runAttendanceForecast({
      totalStudents: 18,
      notPresent: 3,
      schoolDays: 10,
      runs: 200,
      seed: 1234,
    })
    expect(forecast.engine).toBe('js')
    expect(forecast.totalSimulatedDays).toBe(2000)
    expect(forecast.p95PeakAbsent).toBeGreaterThanOrEqual(1)
  })
})
