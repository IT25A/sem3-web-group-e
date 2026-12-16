import { request } from './client'

/**
 * Auth-API (Endpoints #1 & #2 laut Contract).
 * `USE_MOCK = false` schaltet auf das echte Backend um.
 */
const USE_MOCK = true

const mockUsers = [
  {
    name: 'Max Mustermann',
    email: 'lehrer@schule.de',
    subject: 'Mathematik',
    role: 'Lehrer',
    password: 'schulkompass123',
  },
]

/**
 * Meldet einen Benutzer an und liefert Token sowie Benutzerprofil (POST /auth/login).
 * @param {{email: string, password: string}} credentials
 * @returns {Promise<{token: string, user: {name: string, email: string, subject: string, role: string}}>}
 */
export async function login({ email, password }) {
  if (!USE_MOCK) {
    return request('/auth/login', { method: 'POST', body: { email, password } })
  }
  const normalizedEmail = email.trim().toLowerCase()
  const found = mockUsers.find(
    (u) => u.email.toLowerCase() === normalizedEmail && u.password === password,
  )
  if (!found) {
    throw new Error('E-Mail oder Passwort falsch.')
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
 * @param {{name: string, email: string, subject: string, password: string}} data
 * @returns {Promise<{token: string, user: {name: string, email: string, subject: string, role: string}}>}
 */
export async function register({ name, email, subject, password }) {
  if (!USE_MOCK) {
    return request('/auth/register', {
      method: 'POST',
      body: { name, email, subject, password },
    })
  }
  const normalizedEmail = email.trim().toLowerCase()
  if (mockUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('E-Mail bereits registriert.')
  }
  const newUser = {
    name: name.trim(),
    email: email.trim(),
    subject: subject.trim(),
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
