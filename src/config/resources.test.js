import { describe, expect, it } from 'vitest'
import { AUDIO_RESOURCE_BASE_URL, audioResourceUrl } from './resources.js'

describe('resources config', () => {
  it('defines the configured external audio resource base URL', () => {
    expect(AUDIO_RESOURCE_BASE_URL).toBe(
      'https://data-004.0012349.xyz/file/manesec-web01/game-japanese-katsuyou-basic/',
    )
  })

  it('resolves lesson and arbitrary .bin filenames under the base URL', () => {
    expect(audioResourceUrl('lesson10.bin')).toBe(
      'https://data-004.0012349.xyz/file/manesec-web01/game-japanese-katsuyou-basic/lesson10.bin',
    )
    expect(audioResourceUrl('xxx.bin')).toBe(
      'https://data-004.0012349.xyz/file/manesec-web01/game-japanese-katsuyou-basic/xxx.bin',
    )
  })

  it('keeps the last path segment when a custom baseUrl omits the trailing slash', () => {
    expect(audioResourceUrl('lesson2.bin', 'https://cdn.example.com/audio/v1')).toBe(
      'https://cdn.example.com/audio/v1/lesson2.bin',
    )
    expect(audioResourceUrl('lesson2.bin', 'dict/resource')).toBe('dict/resource/lesson2.bin')
  })

  it('strips leading slashes on file so the base path is preserved', () => {
    expect(audioResourceUrl('/lesson5.bin')).toBe(
      'https://data-004.0012349.xyz/file/manesec-web01/game-japanese-katsuyou-basic/lesson5.bin',
    )
  })

  it('throws on empty or non-string file names', () => {
    expect(() => audioResourceUrl('')).toThrow()
    expect(() => audioResourceUrl('   ')).toThrow()
    expect(() => audioResourceUrl('/')).toThrow()
    expect(() => audioResourceUrl(null)).toThrow()
    expect(() => audioResourceUrl(undefined)).toThrow()
  })
})
