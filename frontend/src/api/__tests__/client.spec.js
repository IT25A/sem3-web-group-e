import { describe, it, expect, vi, afterEach } from 'vitest'
import { request, ApiError, formatApiError } from '../client'

afterEach(() => vi.restoreAllMocks())

describe('request', () => {
  it('liefert geparstes JSON bei Erfolg und sendet Auth-/JSON-Header', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ a: 1 }),
    })
    vi.stubGlobal('fetch', fetchMock)

    expect(await request('/x', { method: 'POST', body: { b: 2 }, token: 'tok' })).toEqual({ a: 1 })
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/x$/),
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: 'Bearer tok',
        },
        body: JSON.stringify({ b: 2 }),
      }),
    )
  })

  it('liefert null bei Status 204, 205 und Content-Length 0', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ ok: true, status: 204, headers: { get: () => null } })
        .mockResolvedValueOnce({ ok: true, status: 205, headers: { get: () => null } })
        .mockResolvedValueOnce({ ok: true, status: 200, headers: { get: () => '0' } }),
    )
    expect(await request('/students/1', { method: 'DELETE' })).toBeNull()
    expect(await request('/students/1', { method: 'DELETE' })).toBeNull()
    expect(await request('/students/1', { method: 'DELETE' })).toBeNull()
  })

  it('wirft ApiError mit Status und JSON-Fehlerdetails bei Fehler', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({
          error: { code: 'NOT_FOUND', message: 'Schüler fehlt', details: ['id'] },
        }),
      }),
    )
    await expect(request('/x')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
      message: 'Schüler fehlt',
      details: ['id'],
    })
    await expect(request('/x')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('formatApiError', () => {
  it('übersetzt HTTP-Statuscodes und Netzwerkfehler in verständliche Meldungen', () => {
    expect(formatApiError(new ApiError(401, 'Unauthorized'), 'Fallback')).toContain(
      'Sitzung abgelaufen',
    )
    expect(formatApiError(new ApiError(401, 'E-Mail oder Passwort falsch.'), 'Fallback')).toBe(
      'E-Mail oder Passwort falsch.',
    )
    expect(formatApiError(new ApiError(403, 'Forbidden'), 'Fallback')).toContain(
      'Keine Berechtigung',
    )
    expect(formatApiError(new ApiError(404, 'Not Found'), 'Nicht da')).toBe('Nicht da')
    expect(formatApiError(new ApiError(409, 'Bereits vergeben'), 'Fallback')).toBe(
      'Bereits vergeben',
    )
    expect(formatApiError(new ApiError(400, 'Ungültig'), 'Fallback')).toBe('Ungültig')
    expect(formatApiError(new ApiError(422, 'Validierungsfehler'), 'Fallback')).toBe(
      'Validierungsfehler',
    )
    expect(formatApiError(new ApiError(500, 'Internal Error'), 'Server down')).toBe('Server down')
    expect(formatApiError(new ApiError(503, 'Unavailable'), '')).toContain('Serverfehler')
    expect(formatApiError(new TypeError('Failed to fetch'), 'Fallback')).toContain(
      'Server nicht erreichbar',
    )
    expect(formatApiError(new Error('Netzwerkfehler'), 'Fallback')).toBe('Netzwerkfehler')
    expect(formatApiError('unknown', 'Fallback')).toBe('Fallback')
  })
})
