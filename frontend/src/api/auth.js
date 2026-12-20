import { ApiError, request, USE_MOCK } from './client'

/**
 * Auth-API (Endpoints #1 & #2 laut Contract).
 * `VITE_USE_MOCK=false` schaltet zentral auf das echte Backend um.
 */

const mockUsers = [
  {
    name: 'Max Mustermann',
    email: 'lehrer@schule.de',
    subject: 'Mathematik',
    role: 'Lehrer',
    password: 'schulkompass123',
  }, 
  {
    name: 'Erika Mustermann',
    email: 'sekretariat@schule.de',
    role: 'Sekretariat',
    password: 'schulkompass321',
  },
  {
    name: 'Hans Meyer',
    email: 'schueler@schule.de',
    class: '10a',
    role: 'Schueler',
    password: 'schulkompass',
  }
]

/**
 * Meldet einen Benutzer an und liefert Token sowie Benutzerprofil (POST /auth/login).
 * @param {{email: string, password: string}} credentials Zugangsdaten
 * @returns {Promise<{token: string, user: {name: string, email: string, subject: string, role: string}}>} Session-Objekt
 * @throws {ApiError} Bei ungültigen Zugangsdaten (401) oder API-Fehlern
 */
export async function login({ email, password }) {
  const cleanEmail = email.trim()
  if (!USE_MOCK) {
    return request('/auth/login', { method: 'POST', body: { email: cleanEmail, password } })
  }
  const normalizedEmail = cleanEmail.toLowerCase()
  const found = mockUsers.find(
    (u) => u.email.toLowerCase() === normalizedEmail && u.password === password,
  )
  if (!found) {
    throw new ApiError(401, 'E-Mail oder Passwort falsch.', 'INVALID_CREDENTIALS')
  }
  return {
    token: `mock-token-${Date.now()}`,
    user: {
      name: found.name,
      email: found.email,
      subject: found.subject,
      role: found.role,
    },
  }
}

/**
 * Registriert einen neuen Lehrer und liefert Token sowie Benutzerprofil (POST /auth/register).
 * @param {{name: string, email: string, subject: string, password: string}} data Registrierungsdaten
 * @returns {Promise<{token: string, user: {name: string, email: string, subject: string, role: string}}>} Session-Objekt
 * @throws {ApiError} Bei bereits registrierter E-Mail (409) oder API-Fehlern
 */
export async function register({ name, email, subject, password }) {
  const cleanName = name.trim()
  const cleanEmail = email.trim()
  const cleanSubject = subject.trim()
  if (!USE_MOCK) {
    return request('/auth/register', {
      method: 'POST',
      body: { name: cleanName, email: cleanEmail, subject: cleanSubject, password },
    })
  }
  const normalizedEmail = cleanEmail.toLowerCase()
  if (mockUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new ApiError(409, 'E-Mail bereits registriert.', 'EMAIL_EXISTS')
  }
  const newUser = {
    name: cleanName,
    email: cleanEmail,
    subject: cleanSubject,
    role: 'Lehrer',
    password,
  }
  mockUsers.push(newUser)
  return {
    token: `mock-token-${Date.now()}`,
    user: {
      name: newUser.name,
      email: newUser.email,
      subject: newUser.subject,
      role: newUser.role,
    },
  }
}
