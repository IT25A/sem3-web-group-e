/** HTTP-Fehler mit maschinenlesbarem Code; der zentrale Error-Handler gibt ihn im Contract-Format aus. */
export class HttpError extends Error {
  status: number
  code: string
  details: string[]

  /**
   * @param status HTTP-Statuscode
   * @param code Maschinenlesbarer Fehlercode (z. B. `NOT_FOUND`)
   * @param message Lesbare Fehlermeldung
   * @param details Optionale Detailmeldungen (z. B. Validierungsfehler)
   */
  constructor(status: number, code: string, message: string, details: string[] = []) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

/**
 * Erzeugt einen 400-Fehler für ungültige Eingaben.
 * @param details Liste der Validierungsfehler
 * @returns Fehler mit Code `VALIDATION_ERROR`
 */
export function validationError(details: string[]): HttpError {
  return new HttpError(400, 'VALIDATION_ERROR', details[0] ?? 'Ungültige Eingabe.', details)
}

/**
 * Erzeugt einen 404-Fehler.
 * @param message Fehlermeldung
 * @returns Fehler mit Code `NOT_FOUND`
 */
export function notFound(message = 'Nicht gefunden'): HttpError {
  return new HttpError(404, 'NOT_FOUND', message)
}

/**
 * Wandelt einen Pfad-Parameter in eine positive Ganzzahl um.
 * @param raw Roher Parameterwert aus der URL
 * @returns Gültige ID
 * @throws {HttpError} 404, wenn der Wert keine positive Ganzzahl ist (die Ressource kann dann nicht existieren)
 */
export function parseId(raw: unknown): number {
  const id = typeof raw === 'string' ? Number(raw) : Number.NaN
  if (!Number.isInteger(id) || id < 1) throw notFound()
  return id
}
