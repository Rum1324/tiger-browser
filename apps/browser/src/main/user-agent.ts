/**
 * Tiger sends Electron's own User-Agent, with the app token normalised to `Tiger/<version>`.
 *
 * Measured on a founder's Mac on 2026-11-28 (docs/research/spike-result-2026-11-28.md): Google refuses
 * sign-in when a Chrome-shaped User-Agent meets Electron's empty `window.chrome`, and accepts the
 * honest Electron User-Agent; Docs, Drive, Slack and Notion worked with it. Do not strip the Electron
 * token and do not imitate Chrome: that combination is the one Google rejects.
 */
export function engineUserAgent(electronUa: string, appVersion: string): string {
  // The default app token comes from the package name, which may hold characters a User-Agent
  // product token cannot (a scoped name has "@" and "/").
  const version = appVersion.replace(/[^0-9A-Za-z.+-]/g, '') || '0'
  return electronUa.replace(/(\(KHTML, like Gecko\))\s+.*?(Chrome\/)/, `$1 Tiger/${version} $2`)
}
