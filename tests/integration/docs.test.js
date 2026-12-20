import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir, access } from 'node:fs/promises'
import { resolve, dirname } from 'node:path'

// Relative links on GitHub must also work in a fresh clone without dist or Blender.
test('documentation links and screenshot paths resolve to repository files', async () => {
  const guides = (await readdir('docs')).filter((f) => f.endsWith('.md')).map((f) => 'docs/' + f)
  for (const file of ['README.md', 'CONTRIBUTING.md', ...guides]) {
    const md = await readFile(file, 'utf8')
    for (const match of md.matchAll(/\]\(([^)]+)\)|<img\b[^>]*src="([^"]+)"/g)) {
      const link = match[1] ?? match[2]
      if (/^(https?:|#)/.test(link)) continue
      const path = decodeURIComponent(link.split('#')[0])
      await assert.doesNotReject(access(resolve(dirname(file), path)), file + ' → ' + link)
    }
  }
})
