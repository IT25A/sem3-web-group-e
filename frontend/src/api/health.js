import { request, USE_MOCK } from './client'

/**
 * Health-Check der API (GET /health), z. B. für den API-Status auf der Info-Seite.
 * @returns {Promise<{status: string}>} `{status: 'ok'}`, wenn die API erreichbar ist
 * @throws {ApiError | TypeError} Bei Server- oder Netzwerkfehlern
 */
export async function getApiHealth() {
  if (USE_MOCK) return { status: 'ok' }
  return request('/health')
}
