import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/** Run one fixed system tool without a shell; callers never pass user command lines. */
export async function runCommand(file, args, options = {}) {
  return execFileAsync(file, args, {
    timeout: 30_000,
    maxBuffer: 1024 * 1024,
    ...options,
  })
}
