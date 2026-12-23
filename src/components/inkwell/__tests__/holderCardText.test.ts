import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const styles = readFileSync(new URL('../../../pages/holders-inkwell.css', import.meta.url), 'utf8')

it('clamps each holder stage summary and comment to two lines', () => {
  const clampRule = styles.match(
    /\.inkwell-holders__stage-info\s*,\s*\.inkwell-holders__comment\s*\{([^}]+)\}/,
  )?.[1] ?? ''
  expect(clampRule).toMatch(/display:\s*-webkit-box\s*;/)
  expect(clampRule).toMatch(/-webkit-box-orient:\s*vertical\s*;/)
  expect(clampRule).toMatch(/-webkit-line-clamp:\s*2\s*;/)
  expect(clampRule).toMatch(/overflow:\s*hidden\s*;/)
})
