/**
 * Side by side at 2x for one region of a screen (development aid):
 *   RIG_SCALE=2 pnpm exec tsx test/rig/crop.mts <screen> <x> <y> <w> <h> [light|dark]
 * Writes test-results/rig/crop/<screen>.png: the design shot's region above, the rig's below.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DESIGN_SHOTS_DIR, SHOTS_DIR, startRig } from './rig.ts'

const [screen = '01-browse', x = '0', y = '0', w = '720', h = '450', themeArg] =
  process.argv.slice(2)
const theme = themeArg === 'dark' ? 'dark' : 'light'
const rig = await startRig()
try {
  const shotName = (await rig.shots())[screen] ?? screen
  const { path } = await rig.shot(screen, theme)
  const page = await rig.browser.newPage({
    viewport: { width: Number(w) * 2, height: Number(h) * 4 + 8 },
  })
  const b64 = (p: string) => `data:image/png;base64,${readFileSync(p).toString('base64')}`
  const clip = (src: string) =>
    `<div style="width:${Number(w) * 2}px;height:${Number(h) * 2}px;overflow:hidden;position:relative"><img src="${src}" style="position:absolute;left:${-Number(x) * 2}px;top:${-Number(y) * 2}px;width:2880px;height:1800px"></div>`
  await page.setContent(
    `<body style="margin:0;background:#f0f">${clip(b64(join(DESIGN_SHOTS_DIR, `${shotName}.png`)))}<div style="height:8px"></div>${clip(b64(path))}</body>`,
  )
  const dir = join(SHOTS_DIR, 'crop')
  mkdirSync(dir, { recursive: true })
  const out = join(dir, `${screen}.png`)
  await page.screenshot({ path: out })
  console.log(out)
} finally {
  await rig.close()
}
