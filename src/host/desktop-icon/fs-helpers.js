import { randomUUID } from 'node:crypto'
import { cp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

export async function exists(target) {
  try {
    await stat(target)
    return true
  } catch {
    return false
  }
}

export async function replaceFile(source, target) {
  const temp = `${target}.dc-helper-${process.pid}-${randomUUID()}`
  try {
    await cp(source, temp, { force: true })
    await rename(temp, target)
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {})
    throw error
  }
}

export async function writeTextAtomic(target, text, mode = 0o600) {
  const temp = path.join(path.dirname(target), `.dc-helper-${process.pid}-${randomUUID()}.tmp`)
  try {
    await writeFile(temp, text, { mode })
    await rename(temp, target)
  } catch (error) {
    await rm(temp, { force: true }).catch(() => {})
    throw error
  }
}

export async function readTextIfExists(target) {
  try {
    return await readFile(target, 'utf8')
  } catch {
    return null
  }
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Retry short file locks left by Electron helper processes exiting on Windows. */
export async function withRetry(operation, { attempts = 20, delayMs = 250, sleep = defaultSleep } = {}) {
  let lastError
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation()
    } catch (error) {
      lastError = error
      if (attempt < attempts - 1) await sleep(delayMs)
    }
  }
  throw lastError
}
