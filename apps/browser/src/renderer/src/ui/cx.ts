/** Join class names, skipping falsy ones: `cx('tab', active && 'is-active')`. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ')
}
