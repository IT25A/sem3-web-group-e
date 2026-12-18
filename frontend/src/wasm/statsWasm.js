import statsWasmUrl from './stats.wasm?url'

/**
 * WebAssembly-gestützte Statistik- und Monte-Carlo-Prognose-Engine für SchulKompass.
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
 * JavaScript-Referenzimplementierung der Monte-Carlo-Anwesenheitssimulation (Fallback).
 * @param {number} totalStudents Gesamtzahl der Schüler
 * @param {number} absencePermille Abwesenheitswahrscheinlichkeit in Promille (0..1000)
 * @param {number} schoolDays Anzahl simulierter Unterrichtstage je Lauf
 * @param {number} runs Anzahl der Monte-Carlo-Läufe
 * @param {number} seed Startwert für den deterministischen xorshift32-PRNG
 * @returns {{p95: number, expectedCentis: number, critDayPermille: number, maxObs: number, critPeriodPermille: number}}
 */
function simulateAttendanceRiskJs(totalStudents, absencePermille, schoolDays, runs, seed) {
  const n = Math.min(10000, Math.max(0, Math.trunc(totalStudents)))
  if (n <= 0) {
    return { p95: 0, expectedCentis: 0, critDayPermille: 0, maxObs: 0, critPeriodPermille: 0 }
  }
  const absP = Math.min(1000, Math.max(0, Math.trunc(absencePermille)))
  const days = Math.min(60, Math.max(1, Math.trunc(schoolDays)))
  const runCount = Math.min(10000, Math.max(1, Math.trunc(runs)))

  const hist = new Int32Array(n + 1)
  let rng = (seed | 0) === 0 ? 2463534242 : seed >>> 0
  let maxObs = 0
  let totalAbsent = 0
  let critDays = 0
  let critPeriods = 0

  for (let r = 0; r < runCount; r++) {
    let periodHadCrit = false
    for (let d = 0; d < days; d++) {
      let absent = 0
      for (let s = 0; s < n; s++) {
        rng = (rng ^ (rng << 13)) >>> 0
        rng = (rng ^ (rng >>> 17)) >>> 0
        rng = (rng ^ (rng << 5)) >>> 0
        if (rng % 1000 < absP) absent++
      }
      hist[absent]++
      totalAbsent += absent
      if (absent > maxObs) maxObs = absent
      if ((n - absent) * 100 < n * 80) {
        critDays++
        periodHadCrit = true
      }
    }
    if (periodHadCrit) critPeriods++
  }

  const totalDays = runCount * days
  const threshold = Math.trunc((totalDays * 95 + 99) / 100)
  let cum = 0
  let p95 = maxObs
  for (let i = 0; i <= n; i++) {
    cum += hist[i]
    if (cum >= threshold) {
      p95 = i
      break
    }
  }

  return {
    p95,
    expectedCentis: Math.floor((totalAbsent * 100) / totalDays + 0.5),
    critDayPermille: Math.trunc((critDays * 1000 + Math.trunc(totalDays / 2)) / totalDays),
    maxObs,
    critPeriodPermille: Math.trunc((critPeriods * 1000 + Math.trunc(runCount / 2)) / runCount),
  }
}

/**
 * Führt eine deterministische Monte-Carlo-Anwesenheitsprognose über WebAssembly aus
 * (z. B. 2500 × 20 = 50.000 simulierte Schultage inkl. 95-%-Spitzenbelastung).
 * @param {{totalStudents: number, notPresent: number, schoolDays?: number, runs?: number, seed?: number}} params
 * @returns {Promise<{
 *   attendanceRate: number,
 *   absenceRate: number,
 *   expectedDailyAbsent: number,
 *   p95PeakAbsent: number,
 *   maxObservedAbsent: number,
 *   criticalDayProbability: number,
 *   criticalPeriodProbability: number,
 *   totalSimulatedDays: number,
 *   runs: number,
 *   schoolDays: number,
 *   engine: 'wasm' | 'js',
 *   durationMs: number
 * }>} Prognose-Kennzahlen und Laufzeitinformationen
 */
export async function runAttendanceForecast({
  totalStudents,
  notPresent,
  schoolDays = 20,
  runs = 2500,
  seed = 202612,
}) {
  const started = performance.now()
  const total = Math.max(0, Math.trunc(Number(totalStudents) || 0))
  const absentToday = Math.min(total, Math.max(0, Math.trunc(Number(notPresent) || 0)))
  const presentToday = Math.max(0, total - absentToday)
  const clampedDays = Math.min(60, Math.max(1, Math.trunc(Number(schoolDays) || 20)))
  const clampedRuns = Math.min(10000, Math.max(1, Math.trunc(Number(runs) || 2500)))

  const instance = await loadStatsWasm()
  let attendancePermille
  let sim
  let engine = 'js'

  if (
    instance?.exports?.computeAttendancePermille &&
    instance?.exports?.simulateAttendanceRisk &&
    instance.exports.memory
  ) {
    const { memory, computeAttendancePermille, simulateAttendanceRisk } = instance.exports
    attendancePermille = computeAttendancePermille(presentToday, total)
    const absencePermille = total > 0 ? 1000 - attendancePermille : 0
    const p95 = simulateAttendanceRisk(total, absencePermille, clampedDays, clampedRuns, seed)
    const dv = new DataView(memory.buffer)
    sim = {
      p95,
      expectedCentis: dv.getInt32(1056, true),
      critDayPermille: dv.getInt32(1060, true),
      maxObs: dv.getInt32(1064, true),
      critPeriodPermille: dv.getInt32(1068, true),
    }
    engine = 'wasm'
  } else {
    attendancePermille = total > 0 ? Math.round((presentToday / total) * 1000) : 0
    const absencePermille = total > 0 ? 1000 - attendancePermille : 0
    sim = simulateAttendanceRiskJs(total, absencePermille, clampedDays, clampedRuns, seed)
  }

  return {
    attendanceRate: attendancePermille / 10,
    absenceRate: total > 0 ? (1000 - attendancePermille) / 10 : 0,
    expectedDailyAbsent: sim.expectedCentis / 100,
    p95PeakAbsent: sim.p95,
    maxObservedAbsent: sim.maxObs,
    criticalDayProbability: sim.critDayPermille / 10,
    criticalPeriodProbability: sim.critPeriodPermille / 10,
    totalSimulatedDays: clampedDays * clampedRuns,
    runs: clampedRuns,
    schoolDays: clampedDays,
    engine,
    durationMs: Math.round((performance.now() - started) * 100) / 100,
  }
}
