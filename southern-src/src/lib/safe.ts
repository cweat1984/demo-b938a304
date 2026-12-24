/** Shared sanitizers for storage, URLs, images, and new-tab opens.
 *  Tampered localStorage, pasted links, and uploaded data URLs must never become script or crash a page. */

const DANGEROUS = new Set(['__proto__', 'prototype', 'constructor'])

export const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

export function safeJsonParse(raw: string | null | undefined): unknown {
  if (raw == null || raw === '') return null
  try { return JSON.parse(raw) } catch { return null }
}

export function asArray<T = unknown>(v: unknown): T[] {
  return Array.isArray(v) ? v as T[] : []
}

export function asObject(v: unknown): Record<string, unknown> {
  if (!isPlainObject(v)) return {}
  const out: Record<string, unknown> = {}
  for (const [k, val] of Object.entries(v)) if (!DANGEROUS.has(k)) out[k] = val
  return out
}

export function stripDangerous<T>(v: T): T {
  if (Array.isArray(v)) return v.map(stripDangerous) as T
  if (!isPlainObject(v)) return v
  const out: Record<string, unknown> = {}
  for (const [k, val] of Object.entries(v)) if (!DANGEROUS.has(k)) out[k] = stripDangerous(val)
  return out as T
}

const SAFE_DATA = /^data:(image\/(?:png|jpeg|jpg|gif|webp|svg\+xml)|application\/pdf)[;,]/i

/** Allow http(s), same-page paths, tel/mailto/sms, blob, and image/PDF data URLs. Everything else becomes `fallback`. */
export function safeHref(raw: unknown, fallback = '#'): string {
  const s = String(raw ?? '').trim()
  if (!s) return fallback
  if (s === '#' || s.startsWith('#') || s.startsWith('/') || s.startsWith('./') || s.startsWith('../') || s.startsWith('?')) return s
  if (/^(tel|mailto|sms):/i.test(s)) return s
  if (/^blob:/i.test(s)) return s
  if (SAFE_DATA.test(s)) return s
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) return s
  try {
    const u = new URL(s)
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href
  } catch { /* bad URL */ }
  return fallback
}

export function safeImgSrc(raw: unknown): string | undefined {
  const s = String(raw ?? '').trim()
  if (!s) return undefined
  if (/^data:image\/(?:png|jpeg|jpg|gif|webp|svg\+xml)[;,]/i.test(s) || /^blob:/i.test(s)) return s
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('/') || s.startsWith('./')) return s
  try {
    const u = new URL(s)
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href
  } catch { /* */ }
  return undefined
}

export function safeFileHref(raw: unknown): string | undefined {
  const href = safeHref(raw, '')
  return href || undefined
}

export function openBlank(url: string): Window | null {
  const href = safeHref(url, '')
  if (!href || href === '#') return null
  return window.open(href, '_blank', 'noopener,noreferrer')
}

export function hexColor(v: unknown, fallback: string): string {
  return typeof v === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v) ? v : fallback
}

export function safeSetItem(store: Storage, key: string, value: string): boolean {
  try { store.setItem(key, value); return true } catch { return false }
}
