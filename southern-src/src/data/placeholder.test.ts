import { test } from 'node:test'
import assert from 'node:assert/strict'
import { THEMES, contrast, tokens } from './themes.ts'

test('placeholder text clears 4.5:1 on the input fill', () => {
  for (const theme of THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      const palette = theme.variants[mode]
      if (!palette) continue
      const t = tokens(palette)
      const ratio = contrast(t.placeholder, t.surface2)
      assert.ok(ratio >= 4.5, `${theme.key} ${mode} placeholder ${t.placeholder} on ${t.surface2} is ${ratio.toFixed(2)}:1`)
    }
  }
})
