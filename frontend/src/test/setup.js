import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll } from 'vitest'
import { preloadStatsWasm } from '../wasm/statsWasm'

const __dirname = dirname(fileURLToPath(import.meta.url))
const wasmBytes = readFileSync(resolve(__dirname, '../wasm/stats.wasm'))

beforeAll(async () => {
  await preloadStatsWasm(wasmBytes)
  if (typeof window !== 'undefined') {
    window.scrollTo = () => {}
  }
})
