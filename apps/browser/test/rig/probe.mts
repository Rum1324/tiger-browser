/**
 * Open one rig screen and print what a script evaluates in it (development aid):
 *   pnpm exec tsx test/rig/probe.mts <screen> [light|dark] '<js expression>'
 */
import { startRig } from './rig.ts'

const [screen = '01-browse', theme = 'light', expr = 'document.title'] = process.argv.slice(2)
const rig = await startRig()
try {
  const { page, errors } = await rig.open(screen, theme === 'dark' ? 'dark' : 'light')
  console.log(JSON.stringify(await page.evaluate(expr), null, 1))
  if (errors.length) console.error(errors)
} finally {
  await rig.close()
}
