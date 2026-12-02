/**
 * The project's `.env` and `studio/.env`: the only local record of what `/new-project` created
 * (decision D18). A rerun reads them to skip finished steps.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const LINE = /^\s*([A-Z0-9_]+)\s*=(.*)$/

/** `KEY=value` lines → map; comments and blank lines ignored, a commented-out key is absent. */
export function parseEnv(text: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(LINE)
    if (match?.[1]) values[match[1]] = (match[2] ?? '').trim()
  }
  return values
}

/** Sets `key` in the file's text: replaces its line (also a commented-out one) or appends it. */
export function setEnvValue(text: string, key: string, value: string): string {
  const pattern = new RegExp(`^#?\\s*${key}\\s*=.*$`, 'm')
  const line = `${key}=${value}`
  // A replacer function: `$` in a value is written as it is, never read as a pattern.
  if (pattern.test(text)) return text.replace(pattern, () => line)
  return `${text.replace(/\n*$/, '\n')}${line}\n`
}

export function readEnvFile(path: string): Record<string, string> {
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {}
}

export function writeEnvValues(path: string, values: Record<string, string>): void {
  let text = existsSync(path) ? readFileSync(path, 'utf8') : ''
  for (const [key, value] of Object.entries(values)) text = setEnvValue(text, key, value)
  writeFileSync(path, text)
}
