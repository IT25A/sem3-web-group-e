import { request } from './client'

/**
 * Auth-API: `POST /auth/login` und `POST /auth/register`. Antwort jeweils `{token, user}`.
 */

/** @typedef {{token: string, user: {name: string, email: string, subject: string, role: string, class?: string}}} Session */

/**
 * Meldet einen Benutzer an (POST /auth/login).
 * @param {{email: string, password: string}} credentials Zugangsdaten
 * @returns {Promise<Session>} Token und Benutzerprofil
 * @throws {ApiError} 401 bei falschen Zugangsdaten
 */
export function login({ email, password }) {
  return request('/auth/login', { method: 'POST', body: { email: email.trim(), password } })
}

/**
 * Registriert eine neue Lehrkraft (POST /auth/register).
 * @param {{name: string, email: string, subject: string, password: string}} data Registrierungsdaten
 * @returns {Promise<Session>} Token und Benutzerprofil
 * @throws {ApiError} 409, wenn die E-Mail bereits registriert ist
 */
export function register({ name, email, subject, password }) {
  return request('/auth/register', {
    method: 'POST',
    body: { name: name.trim(), email: email.trim(), subject: subject.trim(), password },
  })
}
