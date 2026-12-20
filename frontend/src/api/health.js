import { request } from './client'

/**
 * Health-Check der API (GET /health), genutzt für den API-Status auf der Info-Seite.
 * @returns {Promise<{status: string}>} `{status: 'ok'}`, wenn die API erreichbar ist
 * @throws {ApiError | TypeError} Bei Server- oder Netzwerkfehlern
 */
export function getApiHealth() {
  return request('/health')
}
