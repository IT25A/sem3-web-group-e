import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, it, expect, vi } from 'vitest'
import {
  analyzeClassDistribution,
  computeAttendanceRate,
  preloadStatsWasm,
  resetWasmInstance,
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

  it('berechnet Anwesenheits- und Abwesenheitsquote über WebAssembly inkl. Clamping', async () => {
    const rate = await computeAttendanceRate({ totalStudents: 18, notPresent: 7 })
    expect(rate.engine).toBe('wasm')
    expect(rate.presentCount).toBe(11)
    expect(rate.absentCount).toBe(7)
    expect(rate.attendanceRate).toBe(61.1)
    expect(rate.absenceRate).toBe(38.9)

    const zero = await computeAttendanceRate({ totalStudents: 0, notPresent: 3 })
    expect(zero.attendanceRate).toBe(0)
    expect(zero.absenceRate).toBe(0)
    expect(zero.presentCount).toBe(0)
    expect(zero.absentCount).toBe(0)

    const clamped = await computeAttendanceRate({ totalStudents: 10, notPresent: 25 })
    expect(clamped.presentCount).toBe(0)
    expect(clamped.absentCount).toBe(10)
    expect(clamped.attendanceRate).toBe(0)
    expect(clamped.absenceRate).toBe(100)
  })

  it('fällt sauber auf JavaScript zurück, wenn WebAssembly nicht geladen werden kann', async () => {
    resetWasmInstance()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const dist = await analyzeClassDistribution([3, 3, 6])
    expect(dist.engine).toBe('js')
    expect(dist.mean).toBe(4)

    const rate = await computeAttendanceRate({ totalStudents: 18, notPresent: 4 })
    expect(rate.engine).toBe('js')
    expect(rate.attendanceRate).toBe(77.8)
    expect(rate.absenceRate).toBe(22.2)
  })

  it('erreicht exakte Rundungsparität zwischen WASM und JS', async () => {
    const halfTie = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 9]
    const wasmDist = await analyzeClassDistribution(halfTie)
    const wasmRate = await computeAttendanceRate({ totalStudents: 18, notPresent: 4 })
    const wasmTieRate = await computeAttendanceRate({ totalStudents: 200, notPresent: 1 })

    resetWasmInstance()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const jsDist = await analyzeClassDistribution(halfTie)
    const jsRate = await computeAttendanceRate({ totalStudents: 18, notPresent: 4 })
    const jsTieRate = await computeAttendanceRate({ totalStudents: 200, notPresent: 1 })

    expect(wasmDist.engine).toBe('wasm')
    expect(jsDist.engine).toBe('js')
    expect(wasmDist.giniPercent).toBe(33.3)
    expect(jsDist.giniPercent).toBe(wasmDist.giniPercent)
    expect(wasmRate.attendanceRate).toBe(jsRate.attendanceRate)
    expect(wasmRate.absenceRate).toBe(jsRate.absenceRate)
    expect(wasmTieRate.attendanceRate).toBe(jsTieRate.attendanceRate)
  })

  it('lädt WASM per instantiateStreaming und fällt bei Streaming-Fehler auf arrayBuffer zurück', async () => {
    const arrayBufferCopy = () =>
      wasmBytes.buffer.slice(wasmBytes.byteOffset, wasmBytes.byteOffset + wasmBytes.byteLength)

    resetWasmInstance()
    const streamSpy = vi
      .spyOn(WebAssembly, 'instantiateStreaming')
      .mockImplementation(async () => WebAssembly.instantiate(arrayBufferCopy()))

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: { get: () => 'application/wasm' },
        clone: () => ({ arrayBuffer: async () => arrayBufferCopy() }),
        arrayBuffer: async () => arrayBufferCopy(),
      }),
    )

    const streamed = await analyzeClassDistribution([4, 4])
    expect(streamed.engine).toBe('wasm')
    expect(streamSpy).toHaveBeenCalledTimes(1)

    resetWasmInstance()
    streamSpy.mockRejectedValueOnce(new Error('streaming unsupported'))
    const buffered = await analyzeClassDistribution([4, 4])
    expect(buffered.engine).toBe('wasm')
    expect(buffered.mean).toBe(4)
  })
})
