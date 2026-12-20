import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { analyzeClassDistribution, preloadStatsWasm, resetWasmInstance } from '../statsWasm'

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

  it('fällt sauber auf JavaScript zurück, wenn WebAssembly nicht geladen werden kann', async () => {
    resetWasmInstance()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const dist = await analyzeClassDistribution([3, 3, 6])
    expect(dist.engine).toBe('js')
    expect(dist.mean).toBe(4)
  })

  it('erreicht exakte Rundungsparität zwischen WASM und JS', async () => {
    const halfTie = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 9]
    const wasmDist = await analyzeClassDistribution(halfTie)

    resetWasmInstance()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    const jsDist = await analyzeClassDistribution(halfTie)

    expect(wasmDist.engine).toBe('wasm')
    expect(jsDist.engine).toBe('js')
    expect(wasmDist.giniPercent).toBe(33.3)
    expect(jsDist.giniPercent).toBe(wasmDist.giniPercent)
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
