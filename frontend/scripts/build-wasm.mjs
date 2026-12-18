import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

/**
 * Zero-Dependency-Compiler für das WebAssembly-Modul `src/wasm/stats.wasm`.
 * Erzeugt die exakte binäre Entsprechung zu `src/wasm/stats.wat`,
 * validiert sie mit `WebAssembly.validate()` und führt integrierte Selbsttests aus.
 */

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUTPUT_PATH = resolve(__dirname, '../src/wasm/stats.wasm')

// WebAssembly MVP Opcodes & Typen
const TYPE_I32 = 0x7f
const TYPE_F64 = 0x7c
const TYPE_FUNC = 0x60
const BLOCK_VOID = 0x40

const OP = {
  UNREACHABLE: 0x00,
  NOP: 0x01,
  BLOCK: 0x02,
  LOOP: 0x03,
  IF: 0x04,
  ELSE: 0x05,
  END: 0x0b,
  BR: 0x0c,
  BR_IF: 0x0d,
  RETURN: 0x0f,
  LOCAL_GET: 0x20,
  LOCAL_SET: 0x21,
  I32_LOAD: 0x28,
  I32_STORE: 0x36,
  F64_STORE: 0x39,
  I32_CONST: 0x41,
  F64_CONST: 0x44,
  I32_EQ: 0x46,
  I32_LT_S: 0x48,
  I32_LT_U: 0x49,
  I32_GT_S: 0x4a,
  I32_LE_S: 0x4c,
  I32_GE_S: 0x4e,
  I32_ADD: 0x6a,
  I32_SUB: 0x6b,
  I32_MUL: 0x6c,
  I32_DIV_S: 0x6d,
  I32_REM_U: 0x70,
  I32_XOR: 0x73,
  I32_SHL: 0x74,
  I32_SHR_U: 0x76,
  F64_ABS: 0x99,
  F64_FLOOR: 0x9c,
  F64_SQRT: 0x9f,
  F64_ADD: 0xa0,
  F64_SUB: 0xa1,
  F64_MUL: 0xa2,
  F64_DIV: 0xa3,
  I32_TRUNC_F64_S: 0xaa,
  F64_CONVERT_I32_S: 0xb7,
}

/**
 * Kodiert eine vorzeichenlose Ganzzahl im LEB128-Format.
 * @param {number} value Nichtnegative Ganzzahl
 * @returns {number[]} LEB128-Bytes
 */
function uleb(value) {
  const bytes = []
  let v = value >>> 0
  do {
    let b = v & 0x7f
    v >>>= 7
    if (v !== 0) b |= 0x80
    bytes.push(b)
  } while (v !== 0)
  return bytes
}

/**
 * Kodiert eine vorzeichenbehaftete 32-Bit-Ganzzahl im SLEB128-Format.
 * @param {number} value Vorzeichenbehaftete Ganzzahl
 * @returns {number[]} SLEB128-Bytes
 */
function sleb(value) {
  const bytes = []
  let v = value | 0
  let more = true
  while (more) {
    let b = v & 0x7f
    v >>= 7
    const signBit = (b & 0x40) !== 0
    if ((v === 0 && !signBit) || (v === -1 && signBit)) {
      more = false
    } else {
      b |= 0x80
    }
    bytes.push(b)
  }
  return bytes
}

/**
 * Kodiert einen 64-Bit-IEEE-754-Float (Little-Endian).
 * @param {number} value Gleitkommazahl
 * @returns {number[]} 8 Bytes im IEEE-754-Format
 */
function f64Bytes(value) {
  const buf = new ArrayBuffer(8)
  new DataView(buf).setFloat64(0, value, true)
  return [...new Uint8Array(buf)]
}

/**
 * Kodiert einen UTF-8-String mit Längenpräfix.
 * @param {string} text Zu kodierender Exportname
 * @returns {number[]} Längenpräfix + UTF-8-Bytes
 */
function str(text) {
  const encoded = [...Buffer.from(text, 'utf8')]
  return [...uleb(encoded.length), ...encoded]
}

/**
 * Erzeugt eine WASM-Sektion mit Section-ID und Byte-Länge.
 * @param {number} id Section-ID
 * @param {number[]} payload Sektionsinhalt
 * @returns {number[]} Vollständige Sektion
 */
function section(id, payload) {
  return [id, ...uleb(payload.length), ...payload]
}

/**
 * Erstellt einen Speicherzugriffs-Befehl (align=2^log2, offset).
 * @param {number} opcode Lade-/Speicher-Opcode
 * @param {number} alignLog2 Ausrichtung als Zweierpotenz
 * @param {number} [offset=0] Statischer Byte-Offset
 * @returns {number[]} Bytefolge
 */
function memOp(opcode, alignLog2, offset = 0) {
  return [opcode, ...uleb(alignLog2), ...uleb(offset)]
}

const i32Const = (n) => [OP.I32_CONST, ...sleb(n)]
const f64Const = (n) => [OP.F64_CONST, ...f64Bytes(n)]
const localGet = (idx) => [OP.LOCAL_GET, ...uleb(idx)]
const localSet = (idx) => [OP.LOCAL_SET, ...uleb(idx)]

/**
 * Baut den Funktionskörper inkl. lokaler Variablendeklarationen.
 * @param {Array<[number, number]>} locals Paare [Anzahl, Typ]
 * @param {number[]} instructions Bytecode-Anweisungen
 * @returns {number[]}
 */
function encodeBody(locals, instructions) {
  const localBytes = [...uleb(locals.length)]
  for (const [count, type] of locals) {
    localBytes.push(...uleb(count), type)
  }
  const body = [...localBytes, ...instructions, OP.END]
  return [...uleb(body.length), ...body]
}

/**
 * Funktion 0: computeAttendancePermille(present: i32, total: i32) -> i32
 * Locals: 0=present, 1=total
 */
function buildComputeAttendancePermille() {
  const code = [
    ...localGet(1),
    ...i32Const(0),
    OP.I32_LE_S,
    OP.IF,
    TYPE_I32,
    ...i32Const(0),
    OP.ELSE,
    ...localGet(0),
    ...i32Const(0),
    OP.I32_LE_S,
    OP.IF,
    TYPE_I32,
    ...i32Const(0),
    OP.ELSE,
    ...localGet(0),
    ...localGet(1),
    OP.I32_GE_S,
    OP.IF,
    TYPE_I32,
    ...i32Const(1000),
    OP.ELSE,
    ...localGet(0),
    ...i32Const(1000),
    OP.I32_MUL,
    ...localGet(1),
    ...i32Const(2),
    OP.I32_DIV_S,
    OP.I32_ADD,
    ...localGet(1),
    OP.I32_DIV_S,
    OP.END,
    OP.END,
    OP.END,
  ]
  return encodeBody([], code)
}

/**
 * Funktion 1: computeClassStats(count: i32) -> f64
 * Locals:
 *  0=count (i32 param)
 *  1=i, 2=j, 3=val, 4=valJ, 5=sum, 6=min, 7=max, 8=gini (8 x i32)
 *  9=mean, 10=diff, 11=sqSum, 12=stdDev, 13=absDiffSum (5 x f64)
 */
function buildComputeClassStats() {
  const L = {
    count: 0,
    i: 1,
    j: 2,
    val: 3,
    valJ: 4,
    sum: 5,
    min: 6,
    max: 7,
    gini: 8,
    mean: 9,
    diff: 10,
    sqSum: 11,
    stdDev: 12,
    absDiffSum: 13,
  }

  const code = [
    // if (count <= 0) { zero outputs; return 0.0 }
    ...localGet(L.count),
    ...i32Const(0),
    OP.I32_LE_S,
    OP.IF,
    BLOCK_VOID,
    ...i32Const(1024),
    ...f64Const(0),
    ...memOp(OP.F64_STORE, 3),
    ...i32Const(1032),
    ...f64Const(0),
    ...memOp(OP.F64_STORE, 3),
    ...i32Const(1040),
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(1044),
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(1048),
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...f64Const(0),
    OP.RETURN,
    OP.END,

    // if (count > 256) count = 256
    ...localGet(L.count),
    ...i32Const(256),
    OP.I32_GT_S,
    OP.IF,
    BLOCK_VOID,
    ...i32Const(256),
    ...localSet(L.count),
    OP.END,

    // val = mem[0]; min = val; max = val; sum = 0; i = 0
    ...i32Const(0),
    ...memOp(OP.I32_LOAD, 2),
    ...localSet(L.val),
    ...localGet(L.val),
    ...localSet(L.min),
    ...localGet(L.val),
    ...localSet(L.max),
    ...i32Const(0),
    ...localSet(L.sum),
    ...i32Const(0),
    ...localSet(L.i),

    // Pass 1: sum, min, max
    OP.LOOP,
    BLOCK_VOID,
    ...localGet(L.i),
    ...i32Const(4),
    OP.I32_MUL,
    ...memOp(OP.I32_LOAD, 2),
    ...localSet(L.val),

    ...localGet(L.sum),
    ...localGet(L.val),
    OP.I32_ADD,
    ...localSet(L.sum),

    ...localGet(L.val),
    ...localGet(L.min),
    OP.I32_LT_S,
    OP.IF,
    BLOCK_VOID,
    ...localGet(L.val),
    ...localSet(L.min),
    OP.END,

    ...localGet(L.val),
    ...localGet(L.max),
    OP.I32_GT_S,
    OP.IF,
    BLOCK_VOID,
    ...localGet(L.val),
    ...localSet(L.max),
    OP.END,

    ...localGet(L.i),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.i),
    ...localGet(L.i),
    ...localGet(L.count),
    OP.I32_LT_S,
    OP.BR_IF,
    0,
    OP.END, // end loop pass1

    // mean = f64(sum) / f64(count)
    ...localGet(L.sum),
    OP.F64_CONVERT_I32_S,
    ...localGet(L.count),
    OP.F64_CONVERT_I32_S,
    OP.F64_DIV,
    ...localSet(L.mean),

    // Pass 2: sqSum & absDiffSum
    ...f64Const(0),
    ...localSet(L.sqSum),
    ...f64Const(0),
    ...localSet(L.absDiffSum),
    ...i32Const(0),
    ...localSet(L.i),

    OP.LOOP,
    BLOCK_VOID,
    ...localGet(L.i),
    ...i32Const(4),
    OP.I32_MUL,
    ...memOp(OP.I32_LOAD, 2),
    ...localSet(L.val),

    ...localGet(L.val),
    OP.F64_CONVERT_I32_S,
    ...localGet(L.mean),
    OP.F64_SUB,
    ...localSet(L.diff),

    ...localGet(L.sqSum),
    ...localGet(L.diff),
    ...localGet(L.diff),
    OP.F64_MUL,
    OP.F64_ADD,
    ...localSet(L.sqSum),

    ...i32Const(0),
    ...localSet(L.j),
    OP.LOOP,
    BLOCK_VOID,
    ...localGet(L.j),
    ...i32Const(4),
    OP.I32_MUL,
    ...memOp(OP.I32_LOAD, 2),
    ...localSet(L.valJ),

    ...localGet(L.absDiffSum),
    ...localGet(L.val),
    ...localGet(L.valJ),
    OP.I32_SUB,
    OP.F64_CONVERT_I32_S,
    OP.F64_ABS,
    OP.F64_ADD,
    ...localSet(L.absDiffSum),

    ...localGet(L.j),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.j),
    ...localGet(L.j),
    ...localGet(L.count),
    OP.I32_LT_S,
    OP.BR_IF,
    0,
    OP.END, // end inner loop

    ...localGet(L.i),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.i),
    ...localGet(L.i),
    ...localGet(L.count),
    OP.I32_LT_S,
    OP.BR_IF,
    0,
    OP.END, // end outer loop

    // stdDev = sqrt(sqSum / f64(count))
    ...localGet(L.sqSum),
    ...localGet(L.count),
    OP.F64_CONVERT_I32_S,
    OP.F64_DIV,
    OP.F64_SQRT,
    ...localSet(L.stdDev),

    // if (sum <= 0) gini = 0 else gini = trunc(floor((absDiffSum / (2 * count * sum)) * 1000 + 0.5))
    ...localGet(L.sum),
    ...i32Const(0),
    OP.I32_LE_S,
    OP.IF,
    BLOCK_VOID,
    ...i32Const(0),
    ...localSet(L.gini),
    OP.ELSE,
    ...localGet(L.absDiffSum),
    ...f64Const(2),
    ...localGet(L.count),
    OP.F64_CONVERT_I32_S,
    ...localGet(L.sum),
    OP.F64_CONVERT_I32_S,
    OP.F64_MUL,
    OP.F64_MUL,
    OP.F64_DIV,
    ...f64Const(1000),
    OP.F64_MUL,
    ...f64Const(0.5),
    OP.F64_ADD,
    OP.F64_FLOOR,
    OP.I32_TRUNC_F64_S,
    ...localSet(L.gini),
    OP.END,

    // Store outputs
    ...i32Const(1024),
    ...localGet(L.mean),
    ...memOp(OP.F64_STORE, 3),
    ...i32Const(1032),
    ...localGet(L.stdDev),
    ...memOp(OP.F64_STORE, 3),
    ...i32Const(1040),
    ...localGet(L.min),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(1044),
    ...localGet(L.max),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(1048),
    ...localGet(L.gini),
    ...memOp(OP.I32_STORE, 2),

    ...localGet(L.mean),
  ]

  return encodeBody(
    [
      [8, TYPE_I32],
      [5, TYPE_F64],
    ],
    code,
  )
}

/**
 * Funktion 2: simulateAttendanceRisk(totalStudents, absencePermille, schoolDays, runs, seed) -> i32
 * Params 0..4, Locals 5..19 (15 x i32) + Local 20 (1 x f64)
 */
function buildSimulateAttendanceRisk() {
  const L = {
    totalStudents: 0,
    absencePermille: 1,
    schoolDays: 2,
    runs: 3,
    seed: 4,
    rng: 5,
    r: 6,
    d: 7,
    s: 8,
    absent: 9,
    maxObs: 10,
    critDays: 11,
    critPeriods: 12,
    periodHadCrit: 13,
    totalDays: 14,
    histAddr: 15,
    cum: 16,
    threshold: 17,
    p95: 18,
    i: 19,
    totalAbsent: 20,
  }

  const clampMin = (localIdx, minVal) => [
    ...localGet(localIdx),
    ...i32Const(minVal),
    OP.I32_LT_S,
    OP.IF,
    BLOCK_VOID,
    ...i32Const(minVal),
    ...localSet(localIdx),
    OP.END,
  ]

  const clampMax = (localIdx, maxVal) => [
    ...localGet(localIdx),
    ...i32Const(maxVal),
    OP.I32_GT_S,
    OP.IF,
    BLOCK_VOID,
    ...i32Const(maxVal),
    ...localSet(localIdx),
    OP.END,
  ]

  const code = [
    // if (totalStudents <= 0) { zero outputs; return 0 }
    ...localGet(L.totalStudents),
    ...i32Const(0),
    OP.I32_LE_S,
    OP.IF,
    BLOCK_VOID,
    ...i32Const(1056),
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(1060),
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(1064),
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(1068),
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...i32Const(0),
    OP.RETURN,
    OP.END,

    ...clampMax(L.totalStudents, 10000),
    ...clampMin(L.absencePermille, 0),
    ...clampMax(L.absencePermille, 1000),
    ...clampMin(L.schoolDays, 1),
    ...clampMax(L.schoolDays, 60),
    ...clampMin(L.runs, 1),
    ...clampMax(L.runs, 10000),

    // Zero histogram [0..totalStudents] at offset 2048
    ...i32Const(0),
    ...localSet(L.i),
    OP.LOOP,
    BLOCK_VOID,
    ...i32Const(2048),
    ...localGet(L.i),
    ...i32Const(4),
    OP.I32_MUL,
    OP.I32_ADD,
    ...i32Const(0),
    ...memOp(OP.I32_STORE, 2),
    ...localGet(L.i),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.i),
    ...localGet(L.i),
    ...localGet(L.totalStudents),
    OP.I32_LE_S,
    OP.BR_IF,
    0,
    OP.END,

    // rng = seed === 0 ? -1831433054 : seed
    ...localGet(L.seed),
    ...localSet(L.rng),
    ...localGet(L.rng),
    ...i32Const(0),
    OP.I32_EQ,
    OP.IF,
    BLOCK_VOID,
    ...i32Const(-1831433054),
    ...localSet(L.rng),
    OP.END,

    ...i32Const(0),
    ...localSet(L.maxObs),
    ...f64Const(0),
    ...localSet(L.totalAbsent),
    ...i32Const(0),
    ...localSet(L.critDays),
    ...i32Const(0),
    ...localSet(L.critPeriods),
    ...i32Const(0),
    ...localSet(L.r),

    // Outer loop: runs
    OP.LOOP,
    BLOCK_VOID,
    ...i32Const(0),
    ...localSet(L.periodHadCrit),
    ...i32Const(0),
    ...localSet(L.d),

    // Middle loop: schoolDays
    OP.LOOP,
    BLOCK_VOID,
    ...i32Const(0),
    ...localSet(L.absent),
    ...i32Const(0),
    ...localSet(L.s),

    // Inner loop: students
    OP.LOOP,
    BLOCK_VOID,
    // xorshift32
    ...localGet(L.rng),
    ...localGet(L.rng),
    ...i32Const(13),
    OP.I32_SHL,
    OP.I32_XOR,
    ...localSet(L.rng),

    ...localGet(L.rng),
    ...localGet(L.rng),
    ...i32Const(17),
    OP.I32_SHR_U,
    OP.I32_XOR,
    ...localSet(L.rng),

    ...localGet(L.rng),
    ...localGet(L.rng),
    ...i32Const(5),
    OP.I32_SHL,
    OP.I32_XOR,
    ...localSet(L.rng),

    // if ((rng >>> 0) % 1000 < absencePermille) absent++
    ...localGet(L.rng),
    ...i32Const(1000),
    OP.I32_REM_U,
    ...localGet(L.absencePermille),
    OP.I32_LT_U,
    OP.IF,
    BLOCK_VOID,
    ...localGet(L.absent),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.absent),
    OP.END,

    ...localGet(L.s),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.s),
    ...localGet(L.s),
    ...localGet(L.totalStudents),
    OP.I32_LT_S,
    OP.BR_IF,
    0,
    OP.END, // end studentLoop

    // histAddr = 2048 + absent * 4; mem[histAddr]++
    ...i32Const(2048),
    ...localGet(L.absent),
    ...i32Const(4),
    OP.I32_MUL,
    OP.I32_ADD,
    ...localSet(L.histAddr),
    ...localGet(L.histAddr),
    ...localGet(L.histAddr),
    ...memOp(OP.I32_LOAD, 2),
    ...i32Const(1),
    OP.I32_ADD,
    ...memOp(OP.I32_STORE, 2),

    // totalAbsent += f64(absent)
    ...localGet(L.totalAbsent),
    ...localGet(L.absent),
    OP.F64_CONVERT_I32_S,
    OP.F64_ADD,
    ...localSet(L.totalAbsent),

    // if (absent > maxObs) maxObs = absent
    ...localGet(L.absent),
    ...localGet(L.maxObs),
    OP.I32_GT_S,
    OP.IF,
    BLOCK_VOID,
    ...localGet(L.absent),
    ...localSet(L.maxObs),
    OP.END,

    // Critical day: (totalStudents - absent) * 100 < totalStudents * 80
    ...localGet(L.totalStudents),
    ...localGet(L.absent),
    OP.I32_SUB,
    ...i32Const(100),
    OP.I32_MUL,
    ...localGet(L.totalStudents),
    ...i32Const(80),
    OP.I32_MUL,
    OP.I32_LT_S,
    OP.IF,
    BLOCK_VOID,
    ...localGet(L.critDays),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.critDays),
    ...i32Const(1),
    ...localSet(L.periodHadCrit),
    OP.END,

    ...localGet(L.d),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.d),
    ...localGet(L.d),
    ...localGet(L.schoolDays),
    OP.I32_LT_S,
    OP.BR_IF,
    0,
    OP.END, // end dayLoop

    ...localGet(L.periodHadCrit),
    OP.IF,
    BLOCK_VOID,
    ...localGet(L.critPeriods),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.critPeriods),
    OP.END,

    ...localGet(L.r),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.r),
    ...localGet(L.r),
    ...localGet(L.runs),
    OP.I32_LT_S,
    OP.BR_IF,
    0,
    OP.END, // end runLoop

    // totalDays = runs * schoolDays
    ...localGet(L.runs),
    ...localGet(L.schoolDays),
    OP.I32_MUL,
    ...localSet(L.totalDays),

    // threshold = (totalDays * 95 + 99) / 100
    ...localGet(L.totalDays),
    ...i32Const(95),
    OP.I32_MUL,
    ...i32Const(99),
    OP.I32_ADD,
    ...i32Const(100),
    OP.I32_DIV_S,
    ...localSet(L.threshold),

    // p95 scan over histogram
    ...i32Const(0),
    ...localSet(L.cum),
    ...localGet(L.maxObs),
    ...localSet(L.p95),
    ...i32Const(0),
    ...localSet(L.i),

    OP.BLOCK,
    BLOCK_VOID,
    OP.LOOP,
    BLOCK_VOID,
    ...localGet(L.cum),
    ...i32Const(2048),
    ...localGet(L.i),
    ...i32Const(4),
    OP.I32_MUL,
    OP.I32_ADD,
    ...memOp(OP.I32_LOAD, 2),
    OP.I32_ADD,
    ...localSet(L.cum),

    ...localGet(L.cum),
    ...localGet(L.threshold),
    OP.I32_GE_S,
    OP.IF,
    BLOCK_VOID,
    ...localGet(L.i),
    ...localSet(L.p95),
    OP.BR,
    2, // break out of block $foundP95 (depth: if=0, loop=1, block=2)
    OP.END,

    ...localGet(L.i),
    ...i32Const(1),
    OP.I32_ADD,
    ...localSet(L.i),
    ...localGet(L.i),
    ...localGet(L.totalStudents),
    OP.I32_LE_S,
    OP.BR_IF,
    0,
    OP.END,
    OP.END,

    // Store outputs: 1056..1068
    // 1056: expectedDailyAbsentCentis = trunc(floor((totalAbsent * 100) / totalDays + 0.5))
    ...i32Const(1056),
    ...localGet(L.totalAbsent),
    ...f64Const(100),
    OP.F64_MUL,
    ...localGet(L.totalDays),
    OP.F64_CONVERT_I32_S,
    OP.F64_DIV,
    ...f64Const(0.5),
    OP.F64_ADD,
    OP.F64_FLOOR,
    OP.I32_TRUNC_F64_S,
    ...memOp(OP.I32_STORE, 2),

    // 1060: criticalDayPermille = (critDays * 1000 + totalDays / 2) / totalDays
    ...i32Const(1060),
    ...localGet(L.critDays),
    ...i32Const(1000),
    OP.I32_MUL,
    ...localGet(L.totalDays),
    ...i32Const(2),
    OP.I32_DIV_S,
    OP.I32_ADD,
    ...localGet(L.totalDays),
    OP.I32_DIV_S,
    ...memOp(OP.I32_STORE, 2),

    // 1064: maxObs
    ...i32Const(1064),
    ...localGet(L.maxObs),
    ...memOp(OP.I32_STORE, 2),

    // 1068: criticalPeriodPermille = (critPeriods * 1000 + runs / 2) / runs
    ...i32Const(1068),
    ...localGet(L.critPeriods),
    ...i32Const(1000),
    OP.I32_MUL,
    ...localGet(L.runs),
    ...i32Const(2),
    OP.I32_DIV_S,
    OP.I32_ADD,
    ...localGet(L.runs),
    OP.I32_DIV_S,
    ...memOp(OP.I32_STORE, 2),

    ...localGet(L.p95),
  ]

  return encodeBody(
    [
      [15, TYPE_I32],
      [1, TYPE_F64],
    ],
    code,
  )
}

/** Baut das komplette WASM-Modul als Uint8Array zusammen. */
function buildModuleBytes() {
  // Type Section (1):
  // 0: (i32, i32) -> i32
  // 1: (i32) -> f64
  // 2: (i32, i32, i32, i32, i32) -> i32
  const typeSection = section(1, [
    3,
    TYPE_FUNC,
    2,
    TYPE_I32,
    TYPE_I32,
    1,
    TYPE_I32,
    TYPE_FUNC,
    1,
    TYPE_I32,
    1,
    TYPE_F64,
    TYPE_FUNC,
    5,
    TYPE_I32,
    TYPE_I32,
    TYPE_I32,
    TYPE_I32,
    TYPE_I32,
    1,
    TYPE_I32,
  ])

  // Function Section (3): [typeIdx 0, typeIdx 1, typeIdx 2]
  const functionSection = section(3, [3, 0, 1, 2])

  // Memory Section (5): 1 memory with initial 1 page, no max
  const memorySection = section(5, [1, 0x00, 1])

  // Export Section (7): memory + 3 Funktionen
  const exportSection = section(7, [
    4,
    ...str('memory'),
    0x02,
    0,
    ...str('computeAttendancePermille'),
    0x00,
    0,
    ...str('computeClassStats'),
    0x00,
    1,
    ...str('simulateAttendanceRisk'),
    0x00,
    2,
  ])

  // Code Section (10)
  const bodies = [
    buildComputeAttendancePermille(),
    buildComputeClassStats(),
    buildSimulateAttendanceRisk(),
  ]
  const codeSection = section(10, [bodies.length, ...bodies.flat()])

  return new Uint8Array([
    0x00,
    0x61,
    0x73,
    0x6d, // \0asm
    0x01,
    0x00,
    0x00,
    0x00, // version 1
    ...typeSection,
    ...functionSection,
    ...memorySection,
    ...exportSection,
    ...codeSection,
  ])
}

/** Validiert das erzeugte WASM-Binary und prüft alle 3 exportierten Funktionen. */
async function verifyModule(bytes) {
  assert.equal(WebAssembly.validate(bytes), true, 'WebAssembly.validate fehlgeschlagen')
  const { instance } = await WebAssembly.instantiate(bytes)
  const { memory, computeAttendancePermille, computeClassStats, simulateAttendanceRisk } =
    instance.exports

  assert.equal(computeAttendancePermille(11, 18), 611)
  assert.equal(computeAttendancePermille(0, 18), 0)
  assert.equal(computeAttendancePermille(10, 0), 0)
  assert.equal(computeAttendancePermille(18, 18), 1000)

  const view = new Int32Array(memory.buffer)
  const sampleClasses = [2, 4, 2, 4]
  sampleClasses.forEach((n, idx) => {
    view[idx] = n
  })
  const mean = computeClassStats(sampleClasses.length)
  assert.equal(mean, 3)

  const dv = new DataView(memory.buffer)
  assert.equal(dv.getFloat64(1024, true), 3)
  assert.equal(dv.getFloat64(1032, true), 1)
  assert.equal(dv.getInt32(1040, true), 2)
  assert.equal(dv.getInt32(1044, true), 4)
  assert.equal(dv.getInt32(1048, true), 167) // 1/6 = 166.67 -> 167 permille

  const p95 = simulateAttendanceRisk(18, 389, 20, 1000, 202612)
  const expectedCentis = dv.getInt32(1056, true)
  const critDayPermille = dv.getInt32(1060, true)
  const maxObs = dv.getInt32(1064, true)
  const critPeriodPermille = dv.getInt32(1068, true)

  assert.ok(p95 >= 7 && p95 <= 15, `Unerwartetes p95: ${p95}`)
  assert.ok(
    expectedCentis >= 600 && expectedCentis <= 800,
    `Unerwarteter Mittelwert: ${expectedCentis}`,
  )
  assert.ok(maxObs >= p95, 'maxObs muss >= p95 sein')
  assert.ok(critDayPermille > 0 && critDayPermille <= 1000)
  assert.ok(critPeriodPermille >= critDayPermille)

  // Regressionstest: exakte .5-Gini-Rundung (332.5 -> 333, konform zu JS Math.round)
  const halfTieClasses = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 9]
  halfTieClasses.forEach((n, idx) => {
    view[idx] = n
  })
  computeClassStats(halfTieClasses.length)
  assert.equal(dv.getInt32(1048, true), 333)

  // Regressionstest: kein i32-Overflow bei großer Schülerzahl und vielen Simulationstagen
  simulateAttendanceRisk(500, 500, 40, 2500, 202612)
  const largeExpectedCentis = dv.getInt32(1056, true)
  assert.ok(
    largeExpectedCentis >= 24000 && largeExpectedCentis <= 26000,
    `Overflow-Schutz fehlgeschlagen: ${largeExpectedCentis}`,
  )
}

const bytes = buildModuleBytes()
await verifyModule(bytes)
writeFileSync(OUTPUT_PATH, bytes)
console.log(
  `stats.wasm erfolgreich erzeugt und validiert (${bytes.length} Bytes) -> ${OUTPUT_PATH}`,
)
