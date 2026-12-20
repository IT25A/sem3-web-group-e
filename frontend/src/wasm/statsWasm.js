import statsWasmUrl from './stats.wasm?url'

/**
 * WebAssembly-gestützte Statistik-Engine für SchulKompass.
 * Nutzt das kompilierte Modul `stats.wasm` und fällt nur bei fehlender WASM-Unterstützung
 * deterministisch auf eine äquivalente JavaScript-Berechnung zurück.
 */

let instancePromise = null

/**
 * Instanziiert das WebAssembly-Statistikmodul direkt aus Rohbytes (z. B. für Tests).
 * @param {ArrayBuffer | ArrayBufferView} bytes Binärdaten von `stats.wasm`
 * @returns {Promise<WebAssembly.Instance>} Instanziiertes WebAssembly-Modul
 */
export async function preloadStatsWasm(bytes) {
  const result = await WebAssembly.instantiate(bytes)
  instancePromise = Promise.resolve(result.instance)
  return result.instance
}

/**
 * Setzt die zwischengespeicherte WebAssembly-Instanz zurück (z. B. für Tests).
 */
export function resetWasmInstance() {
  instancePromise = null
}

/**
 * Lädt und instanziiert `stats.wasm` einmalig als Singleton.
 * @returns {Promise<WebAssembly.Instance | null>} WebAssembly-Instanz oder `null` bei Fallback
 */
export async function loadStatsWasm() {
  if (typeof WebAssembly !== 'object') return null
  if (instancePromise) return instancePromise

  instancePromise = (async () => {
    try {
      if (typeof fetch !== 'function') return null
      const res = await fetch(statsWasmUrl)
      if (!res.ok) throw new Error(`WASM HTTP ${res.status}`)
      const contentType = res.headers?.get?.('content-type') ?? ''
      const canStream =
        typeof WebAssembly.instantiateStreaming === 'function' &&
        !String(statsWasmUrl).startsWith('data:') &&
        contentType.includes('application/wasm')
      if (canStream) {
        try {
          const { instance } = await WebAssembly.instantiateStreaming(res.clone())
          return instance
        } catch {
          // Fallback auf arrayBuffer(), falls Streaming im Browser/Server fehlschlägt
        }
      }
      const bytes = await res.arrayBuffer()
      const { instance } = await WebAssembly.instantiate(bytes)
      return instance
    } catch {
      return null
    }
  })()

  const instance = await instancePromise
  if (!instance) instancePromise = null
  return instance
}

/**
 * JavaScript-Referenzimplementierung der Klassenverteilungs-Kennzahlen (Fallback).
 * @param {number[]} counts Bereinigte Klassengrößen
 * @returns {{mean: number, stdDev: number, min: number, max: number, giniPermille: number}}
 */
function computeClassStatsJs(counts) {
  const n = counts.length
  if (n === 0) return { mean: 0, stdDev: 0, min: 0, max: 0, giniPermille: 0 }
  const sum = counts.reduce((acc, v) => acc + v, 0)
  const min = Math.min(...counts)
  const max = Math.max(...counts)
  const mean = sum / n
  const sqSum = counts.reduce((acc, v) => acc + (v - mean) ** 2, 0)
  const stdDev = Math.sqrt(sqSum / n)
  let absDiffSum = 0
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      absDiffSum += Math.abs(counts[i] - counts[j])
    }
  }
  const giniPermille = sum > 0 ? Math.round((absDiffSum / (2 * n * sum)) * 1000) : 0
  return { mean, stdDev, min, max, giniPermille }
}

/**
 * Berechnet Kennzahlen zur Klassenverteilung (Mittelwert, Standardabweichung, Min/Max,
 * Gini-Ungleichverteilung und Balance-Score) über WebAssembly.
 * @param {number[]} classCounts Liste der Schülerzahlen je belegter Klasse
 * @returns {Promise<{
 *   classCount: number,
 *   total: number,
 *   mean: number,
 *   stdDev: number,
 *   min: number,
 *   max: number,
 *   giniPercent: number,
 *   balanceScore: number,
 *   engine: 'wasm' | 'js',
 *   durationMs: number
 * }>} Berechnete Verteilungsmetriken
 */
export async function analyzeClassDistribution(classCounts) {
  const started = performance.now()
  const sanitized = Array.isArray(classCounts)
    ? classCounts.slice(0, 256).map((v) => Math.max(0, Math.trunc(Number(v) || 0)))
    : []
  const total = sanitized.reduce((acc, v) => acc + v, 0)
  const instance = await loadStatsWasm()

  let raw
  let engine = 'js'

  if (instance?.exports?.computeClassStats && instance.exports.memory) {
    const { memory, computeClassStats } = instance.exports
    const intView = new Int32Array(memory.buffer)
    for (let i = 0; i < sanitized.length; i++) {
      intView[i] = sanitized[i]
    }
    computeClassStats(sanitized.length)
    const dv = new DataView(memory.buffer)
    raw = {
      mean: dv.getFloat64(1024, true),
      stdDev: dv.getFloat64(1032, true),
      min: dv.getInt32(1040, true),
      max: dv.getInt32(1044, true),
      giniPermille: dv.getInt32(1048, true),
    }
    engine = 'wasm'
  } else {
    raw = computeClassStatsJs(sanitized)
  }

  const giniPercent = Math.round(raw.giniPermille) / 10
  const balanceScore =
    sanitized.length === 0 ? 100 : Math.max(0, Math.round((100 - giniPercent) * 10) / 10)

  return {
    classCount: sanitized.length,
    total,
    mean: Math.round(raw.mean * 100) / 100,
    stdDev: Math.round(raw.stdDev * 100) / 100,
    min: raw.min,
    max: raw.max,
    giniPercent,
    balanceScore,
    engine,
    durationMs: Math.round((performance.now() - started) * 100) / 100,
  }
}

/**
 * Berechnet die gerundete Anwesenheits- und Abwesenheitsquote über WebAssembly.
 * @param {{totalStudents: number, notPresent: number}} params Gesamtzahl und Anzahl nicht anwesender Schüler
 * @returns {Promise<{
 *   attendanceRate: number,
 *   absenceRate: number,
 *   presentCount: number,
 *   absentCount: number,
 *   engine: 'wasm' | 'js',
 *   durationMs: number
 * }>} Berechnete Quoten und Laufzeitinformationen
 */
export async function computeAttendanceRate({ totalStudents, notPresent }) {
  const started = performance.now()
  const total = Math.max(0, Math.trunc(Number(totalStudents) || 0))
  const absentCount = Math.min(total, Math.max(0, Math.trunc(Number(notPresent) || 0)))
  const presentCount = Math.max(0, total - absentCount)

  const instance = await loadStatsWasm()
  let attendancePermille
  let engine = 'js'

  if (instance?.exports?.computeAttendancePermille) {
    attendancePermille = instance.exports.computeAttendancePermille(presentCount, total)
    engine = 'wasm'
  } else {
    attendancePermille =
      total > 0 ? Math.trunc((presentCount * 1000 + Math.trunc(total / 2)) / total) : 0
  }

  return {
    attendanceRate: attendancePermille / 10,
    absenceRate: total > 0 ? (1000 - attendancePermille) / 10 : 0,
    presentCount,
    absentCount,
    engine,
    durationMs: Math.round((performance.now() - started) * 100) / 100,
  }
}
