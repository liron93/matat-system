import type { AdminRole } from '@/lib/admin-roles'

/**
 * Request headers used to forward the result of the auth / admin lookups the
 * middleware already performed, so pages and layouts don't repeat the same
 * network round-trips to Supabase on every navigation.
 *
 * SECURITY — these headers carry authorization data, so they are treated as
 * untrusted input and protected by two independent mechanisms:
 *
 *  1. Each payload is HMAC-signed with a server-only secret (the Supabase
 *     service-role key), so a client cannot forge one — not even on a route the
 *     middleware matcher happens to skip. Payloads also carry a short expiry.
 *  2. The middleware strips any incoming value before setting its own, and the
 *     matcher covers /admin and /api unconditionally, so nothing a client sends
 *     ever survives into a protected render.
 *
 * These headers are internal: they are set on the request by the middleware and
 * consumed by the render, and Next.js does not expose them on the response, so
 * a client cannot observe a valid signature to replay.
 *
 * Verification failure is never fatal: callers fall back to querying Supabase
 * directly, so the worst case is the original (slower) behaviour, never
 * elevated access.
 */
export const USER_HEADER = 'x-matat-user'
export const ADMIN_HEADER = 'x-matat-admin'

export interface SessionUser {
  id: string
  email: string | null
}

export interface AdminHeaderPayload {
  id: string
  email: string
  role: AdminRole
  worker_name: string | null
  team_member_names: string[]
}

const VALID_ROLES: readonly string[] = ['developer', 'team_lead', 'pm', 'super_admin']

const encoder = new TextEncoder()

/** Web Crypto is available in both the Edge (middleware) and Node (render) runtimes. */
async function getKey(): Promise<CryptoKey | null> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) return null
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  )
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const binary = atob(value)
    const bytes = new Uint8Array(new ArrayBuffer(binary.length))
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

/**
 * How long a signed payload stays acceptable. It only has to survive the gap
 * between the middleware running and the render reading it — milliseconds — so
 * this is deliberately short while leaving room for clock skew between the
 * middleware and render runtimes.
 */
const MAX_AGE_MS = 60_000

/** Signs a payload. Returns null if no signing secret is available. */
export async function signPayload(value: unknown): Promise<string | null> {
  const key = await getKey()
  if (!key) return null

  const body = toBase64(
    encoder.encode(JSON.stringify({ v: value, exp: Date.now() + MAX_AGE_MS }))
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(body))
  return `${body}.${toBase64(new Uint8Array(signature))}`
}

/**
 * Verifies and decodes a signed payload. Returns null on any problem — missing
 * header, bad signature, expired, or malformed JSON — which makes the caller
 * fall back to an authoritative database check.
 */
export async function verifyPayload<T>(header: string | null | undefined): Promise<T | null> {
  if (!header) return null

  const separator = header.lastIndexOf('.')
  if (separator <= 0) return null

  const body = header.slice(0, separator)
  const signature = fromBase64(header.slice(separator + 1))
  if (!signature) return null

  const key = await getKey()
  if (!key) return null

  const valid = await crypto.subtle.verify('HMAC', key, signature, encoder.encode(body))
  if (!valid) return null

  const decoded = fromBase64(body)
  if (!decoded) return null

  try {
    const envelope = JSON.parse(new TextDecoder().decode(decoded)) as { v: T; exp: number }
    if (typeof envelope?.exp !== 'number' || envelope.exp < Date.now()) return null
    return envelope.v
  } catch {
    return null
  }
}

/** Rejects anything that isn't a well-formed user payload. */
export function isSessionUser(value: unknown): value is SessionUser {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    (typeof v.email === 'string' || v.email === null)
  )
}

/** Rejects anything that isn't a well-formed admin payload with a known role. */
export function isAdminPayload(value: unknown): value is AdminHeaderPayload {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    typeof v.email === 'string' &&
    typeof v.role === 'string' &&
    VALID_ROLES.includes(v.role) &&
    (typeof v.worker_name === 'string' || v.worker_name === null) &&
    Array.isArray(v.team_member_names) &&
    v.team_member_names.every((n) => typeof n === 'string')
  )
}
