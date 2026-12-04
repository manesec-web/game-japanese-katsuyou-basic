// External audio resource configuration — the one place a developer edits
// the base URL for per-lesson audio `.bin` files.
//
// These are not user settings and are never read from or written to
// localStorage: edit this file and rebuild/redeploy to change the resource host.
export const AUDIO_RESOURCE_BASE_URL =
  'https://data-004.0012349.xyz/file/manesec-web01/game-japanese-katsuyou-basic/'

/**
 * Resolves the download URL for an audio resource file (e.g. `lesson10.bin`).
 */
export function audioResourceUrl(file, baseUrl = AUDIO_RESOURCE_BASE_URL) {
  if (typeof file !== 'string' || file.trim() === '') {
    throw new Error('audioResourceUrl requires a non-empty file name')
  }
  const cleanFile = file.replace(/^\/+/, '')
  if (cleanFile === '') {
    throw new Error('audioResourceUrl requires a non-empty file name')
  }
  const rawBase =
    typeof baseUrl === 'string' && baseUrl.trim() !== '' ? baseUrl : AUDIO_RESOURCE_BASE_URL
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  if (/^https?:\/\//i.test(normalizedBase)) {
    return new URL(cleanFile, normalizedBase).href
  }
  return `${normalizedBase}${cleanFile}`
}
