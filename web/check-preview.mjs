import assert from 'node:assert/strict'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'

// Only the reader shell and its two linked bundles belong on the preview site.
const root = new URL('./dist/', import.meta.url)
const html = readFileSync(new URL('index.html', root), 'utf8')
const assets = [...html.matchAll(/(?:src|href)="\/empyreum\/(assets\/index-[\w-]+\.(?:js|css))"/g)]
  .map(match => match[1])
assert.deepEqual(assets.map(name => name.split('.').pop()).sort(), ['css', 'js'])
assert.deepEqual(readdirSync(root).sort(), ['assets', 'index.html'])
assert.ok(lstatSync(new URL('assets', root)).isDirectory())
assert.deepEqual(readdirSync(new URL('assets', root)).map(name => 'assets/' + name).sort(), assets.sort())
for (const file of ['index.html', ...assets]) {
  const entry = lstatSync(new URL(file, root))
  assert.ok(entry.isFile() && entry.nlink === 1 && entry.size > 0, file)
}
console.log('Verified preview files and /empyreum/ asset paths.')
