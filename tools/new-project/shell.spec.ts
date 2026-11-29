import { describe, expect, it } from 'vitest'

import { plainText, quoteForShell } from './shell'

describe('quoteForShell (cmd.exe)', () => {
  it.each(['develop', 'owner/repo', '--role=editor', 'https://a.vercel.app', 'C:\\path\\x'])(
    'leaves %s as it is',
    (argument) => {
      expect(quoteForShell(argument)).toBe(argument)
    },
  )

  it.each(['Smith & Co', 'a|b', 'x > y', 'a ^ b', 'value(projectId)', 'Café Zürich'])(
    'quotes %s, where cmd.exe reads those characters as text',
    (argument) => {
      expect(quoteForShell(argument)).toBe(`"${argument}"`)
    },
  )

  it.each(['100%', '%PATH%', 'say "hi" & del x', 'two\nlines'])('refuses %j', (argument) => {
    expect(() => quoteForShell(argument)).toThrow(/Refusing/)
  })
})

describe('plainText', () => {
  it('drops what cmd.exe would read, keeps the rest', () => {
    const text = plainText('"Best" 100% Café & Co\nBerlin')
    expect(text).toBe('Best 100 Café & Co Berlin')
    expect(() => quoteForShell(text)).not.toThrow()
  })
})
