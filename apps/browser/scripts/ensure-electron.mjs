// Electron's binary is downloaded by the package's own install script. pnpm 10 runs that script only
// for allow-listed packages, and an install made with another pnpm version, with scripts off, or
// interrupted during the download leaves the package without its binary; electron-vite then stops
// with "Electron uninstall". This check runs before the app starts and downloads the binary if it
// is missing.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const dir = dirname(require.resolve('electron/package.json'))
const pathFile = join(dir, 'path.txt')
const installed =
  existsSync(pathFile) && existsSync(join(dir, 'dist', readFileSync(pathFile, 'utf8')))

if (!installed) {
  console.log('Electron binary not found; downloading it now (once, about 100 MB)...')
  const run = spawnSync(process.execPath, [join(dir, 'install.js')], { stdio: 'inherit' })
  if (run.status !== 0) {
    console.error('Electron download failed. Check the network, then run this command again.')
    process.exit(run.status ?? 1)
  }
}
