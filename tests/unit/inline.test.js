import test from 'node:test'
import assert from 'node:assert/strict'
import { assets, inlinePage } from '../../tools/inline.js'

function fixture() {
  return {
    html: '<html><head><link rel="stylesheet" href="./assets/style.css"></head><body><script type="module" src="./assets/game.js"></script></body></html>',
    style: 'body { background:url(../portrait.webp) }',
    js:
      'const sample = "$&</script>"\n' +
      Object.keys(assets)
        .map((name) => 'load("./' + name + '")')
        .join('\n'),
    licenses: 'A&B<demo>',
    readAsset: (file) => Buffer.from(file),
  }
}

test('inline game embeds every file, escapes scripts and preserves the license text', () => {
  const result = inlinePage(fixture())
  assert.ok(result.includes('$&<\\/script>'))
  assert.ok(result.includes('A&amp;B&lt;demo>'))
  for (const [name, mime] of Object.entries(assets)) {
    assert.ok(result.includes('data:' + mime + ';base64,' + Buffer.from(name).toString('base64')))
  }
  assert.ok(!result.includes('./'))
})

test('an incomplete build fails instead of quietly shipping a broken offline game', () => {
  const base = fixture()
  assert.throws(() => inlinePage({ ...base, html: '<html></html>' }), /layout/)
  assert.throws(() => inlinePage({ ...base, js: '' }), /Missing asset/)
  assert.throws(
    () => inlinePage({ ...base, html: '<img src="./extra.jpg">' + base.html }),
    /external resource/,
  )
})
