#!/usr/bin/env node
// Validates whiteboard drawing payloads either in batch files (--batch) or
// directly inside vol/lesson_1.json .. vol/lesson_50.json (--vol).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateDrawingEntry } from '../src/study/whiteboard.js'

const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const volDir = path.join(rootDir, 'vol')
const LESSON_COUNT = 50
const EXPECTED_TOTAL_VERBS = 386

function argValue(flag) {
  const idx = process.argv.indexOf(flag)
  if (idx < 0 || idx + 1 >= process.argv.length) return null
  return process.argv[idx + 1]
}

function checkBatch(batchFile, manifestFile) {
  const entries = JSON.parse(fs.readFileSync(batchFile, 'utf8'))
  if (!Array.isArray(entries)) {
    console.error('batch file must be a JSON array')
    return 1
  }

  let manifest = null
  if (manifestFile) {
    manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'))
    if (!Array.isArray(manifest)) {
      console.error('manifest file must be a JSON array')
      return 1
    }
    if (entries.length !== manifest.length) {
      console.error(`count mismatch: batch has ${entries.length}, manifest expects ${manifest.length}`)
      return 1
    }
  }

  let failureCount = 0
  entries.forEach((entry, idx) => {
    const expected = manifest
      ? { id: manifest[idx].id, word: manifest[idx].word, reading: manifest[idx].reading }
      : null
    const errs = validateDrawingEntry(entry, expected)
    if (errs.length > 0) {
      failureCount += 1
      console.error(`[${entry?.id ?? `index:${idx}`}] ${entry?.word ?? ''}:`)
      errs.forEach((e) => console.error(`  - ${e}`))
    }
  })

  if (failureCount > 0) {
    console.error(`batch validation failed: ${failureCount}/${entries.length} entry(s) invalid`)
    return 1
  }

  console.log(`batch ok: ${entries.length} entries valid`)
  return 0
}

function checkVol() {
  let seq = 0
  let failures = 0
  const stepsByWord = new Map()

  for (let lesson = 1; lesson <= LESSON_COUNT; lesson += 1) {
    const filePath = path.join(volDir, `lesson_${lesson}.json`)
    if (!fs.existsSync(filePath)) {
      console.error(`missing file: ${filePath}`)
      return 1
    }
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const vols = raw?.[`lesson_${lesson}`]?.vols
    if (!Array.isArray(vols)) {
      console.error(`lesson_${lesson}.json missing vols array`)
      return 1
    }

    vols.forEach((verb, verbIdx) => {
      seq += 1
      const expectedId = `v_${String(seq).padStart(3, '0')}`
      const dict = verb?.['dictionary-form']
      const label = `L${lesson}[${verbIdx}] ${expectedId} (${dict?.vol ?? '?'})`

      if (!Array.isArray(verb.drawing) || verb.drawing.length !== 1) {
        failures += 1
        console.error(`${label}: verb.drawing must be a 1-element array`)
        return
      }

      const entry = verb.drawing[0]
      const errs = validateDrawingEntry(entry, {
        id: expectedId,
        word: dict?.vol,
        reading: dict?.japanese,
      })

      if (errs.length > 0) {
        failures += 1
        console.error(`${label}:`)
        errs.forEach((e) => console.error(`  - ${e}`))
      }

      const stepsSig = JSON.stringify(entry?.steps)
      const prevWord = stepsByWord.get(stepsSig)
      if (prevWord && prevWord !== entry.word) {
        failures += 1
        console.error(`${label}: duplicate steps identical to "${prevWord}"`)
      } else {
        stepsByWord.set(stepsSig, entry.word)
      }
    })
  }

  if (seq !== EXPECTED_TOTAL_VERBS) {
    console.error(`expected ${EXPECTED_TOTAL_VERBS} verbs across 50 lessons, found ${seq}`)
    return 1
  }

  if (failures > 0) {
    console.error(`vol validation failed: ${failures} verb(s) invalid`)
    return 1
  }

  console.log(`vol ok: ${seq}/${EXPECTED_TOTAL_VERBS} verbs valid`)
  return 0
}

try {
  if (process.argv.includes('--vol')) {
    process.exitCode = checkVol()
  } else {
    const batchFile = argValue('--batch')
    if (!batchFile) {
      console.error('usage: node scripts/validate-drawings.mjs --vol | --batch <file> [--manifest <file>]')
      process.exitCode = 1
    } else {
      process.exitCode = checkBatch(batchFile, argValue('--manifest'))
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
