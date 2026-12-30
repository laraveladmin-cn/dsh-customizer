import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { validateDesktopLogoBytes } from './logo-bytes.js'
import { runCommand } from './run.js'
import { resolveDesktopIconPaths } from './state.js'

export const MAC_ICON_SIZES = [
  [16, 'icon_16x16.png'],
  [32, 'icon_16x16@2x.png'],
  [32, 'icon_32x32.png'],
  [64, 'icon_32x32@2x.png'],
  [128, 'icon_128x128.png'],
  [256, 'icon_128x128@2x.png'],
  [256, 'icon_256x256.png'],
  [512, 'icon_256x256@2x.png'],
  [512, 'icon_512x512.png'],
  [1024, 'icon_512x512@2x.png'],
]

/**
 * Turn the current brand Logo into the two macOS icon resources:
 * a 1024px square PNG (used by the About panel) and a multi-size ICNS.
 * Non-square logos are proportionally fitted and padded with white.
 */
export async function buildMacIconAssets({ logoBytes, dataDir, run = runCommand } = {}) {
  const checked = validateDesktopLogoBytes(logoBytes, { allowSvg: true })
  if (!checked.ok) return { ok: false, code: 'DESKTOP_ICON_LOGO_INVALID' }
  const paths = resolveDesktopIconPaths(dataDir)
  const iconsetDir = path.join(paths.stageDir, 'icon.iconset')
  const input = path.join(paths.stageDir, `logo.${checked.meta.ext}`)
  const resized = path.join(paths.stageDir, 'resized.png')
  const padded = path.join(paths.stageDir, 'padded.png')
  try {
    await rm(paths.stageDir, { recursive: true, force: true })
    await mkdir(paths.stageDir, { recursive: true, mode: 0o700 })
    await writeFile(input, logoBytes, { mode: 0o600 })
    await run('/usr/bin/sips', ['-s', 'format', 'png', '-Z', '1024', input, '--out', resized])
    await run('/usr/bin/sips', ['--padToHeightWidth', '1024', '1024', '--padColor', 'ffffff', resized, '--out', padded])
    await copyFile(padded, paths.stagePng)
    await mkdir(iconsetDir, { recursive: true, mode: 0o700 })
    for (const [size, name] of MAC_ICON_SIZES) {
      await run('/usr/bin/sips', ['-z', String(size), String(size), paths.stagePng, '--out', path.join(iconsetDir, name)])
    }
    await run('/usr/bin/iconutil', ['-c', 'icns', iconsetDir, '-o', paths.stageIcns])
    await rm(iconsetDir, { recursive: true, force: true })
    await rm(input, { force: true })
    await rm(resized, { force: true })
    await rm(padded, { force: true })
    return { ok: true }
  } catch {
    await rm(paths.stageDir, { recursive: true, force: true }).catch(() => {})
    return { ok: false, code: 'DESKTOP_ICON_BUILD_FAILED' }
  }
}
