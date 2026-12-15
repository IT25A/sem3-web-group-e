import { describe, it, expect, vi, afterEach } from 'vitest'
import { request, ApiError } from '../client'

afterEach(() => vi.restoreAllMocks())

describe('request', () => {
  it('liefert geparstes JSON bei Erfolg', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ a: 1 }) }),
    )
    expect(await request('/x')).toEqual({ a: 1 })
  })

  it('wirft ApiError mit Status bei Fehler', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 404, statusText: 'Not Found' }),
    )
    await expect(request('/x')).rejects.toMatchObject({ status: 404 })
    await expect(request('/x')).rejects.toBeInstanceOf(ApiError)
  })
})
