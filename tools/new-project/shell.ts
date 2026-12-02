/**
 * Runs the command-line tools (`git`, `gh`, `pnpm`, `vercel`, `gcloud`) and prints progress.
 * Secret values only ever travel through stdin (`input`), never as arguments, and output is never
 * echoed: a step prints what it did, not what it received.
 */
import { spawnSync } from 'node:child_process'

export interface RunOptions {
  cwd?: string
  /** Written to the command's stdin: the only way a secret value reaches a command. */
  input?: string
  /** Return the failure instead of throwing (a lookup that may find nothing). */
  allowFailure?: boolean
}

export interface RunResult {
  ok: boolean
  stdout: string
  stderr: string
}

const SAFE_ARGUMENT = /^[\w@+=:,./\\-]+$/
/** What `cmd.exe` acts on even inside double quotes: variables, the quote itself, line breaks. */
const UNQUOTABLE = /["%\r\n]/

/**
 * On Windows most of these tools are `.cmd` shims that Node starts only through a shell, so the
 * arguments are quoted for `cmd.exe`: inside double quotes `&`, `|`, `<`, `>` and `^` are plain
 * text. They are names, ids and addresses, never secrets; one `cmd.exe` would still read is
 * refused rather than escaped.
 */
export function quoteForShell(argument: string): string {
  if (SAFE_ARGUMENT.test(argument)) return argument
  if (UNQUOTABLE.test(argument)) {
    throw new Error(`Refusing a command argument with ", % or a line break: ${argument}`)
  }
  return `"${argument}"`
}

/** Free text from the answers (a client or site name) made safe for `quoteForShell`. */
export function plainText(text: string): string {
  return text
    .replace(/["%]/g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
}

export function run(command: string, args: string[], options: RunOptions = {}): RunResult {
  const windows = process.platform === 'win32'
  const result = spawnSync(command, windows ? args.map(quoteForShell) : args, {
    cwd: options.cwd,
    input: options.input,
    encoding: 'utf8',
    shell: windows,
    maxBuffer: 64 * 1024 * 1024,
  })
  const outcome = {
    ok: result.status === 0,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  }
  if (!outcome.ok && !options.allowFailure) {
    throw new Error(`${command} ${args[0] ?? ''} failed: ${outcome.stderr.trim().slice(0, 2000)}`)
  }
  return outcome
}

/** `run` for commands that answer JSON. */
export function runJson<T>(command: string, args: string[], options: RunOptions = {}): T {
  return JSON.parse(run(command, args, options).stdout) as T
}

export function say(message: string): void {
  process.stdout.write(`${message}\n`)
}

export function step(name: string, outcome: 'done' | 'skipped' | 'manual', detail = ''): void {
  const icon = { done: '✔', skipped: '↷', manual: '✋' }[outcome]
  say(`${icon} ${name}${detail ? `: ${detail}` : ''}`)
}
