import assert from 'node:assert/strict'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'

// Allow only the reader shell, its two linked bundles and one lazy renderer.
const root = new URL('./dist/', import.meta.url)
const html = readFileSync(new URL('index.html', root), 'utf8')
const assets = [...html.matchAll(/(?:src|href)="\.\/(assets\/index-[\w-]+\.(?:js|css))"/g)]
  .map(match => match[1])
assert.deepEqual(assets.map(name => name.split('.').pop()).sort(), ['css', 'js'])
const entry = readFileSync(new URL(assets.find(path => path.endsWith('.js')), root), 'utf8')
const imports = [...entry.matchAll(/import\("\.\/(constellation-[\w-]+\.js)"\)/g)]
assert.equal(imports.length, 1)
assets.push('assets/' + imports[0][1])
assert.ok(readFileSync(new URL(assets.at(-1), root), "utf8").includes("three.js authors"))
assert.deepEqual(readdirSync(root).sort(), ['assets', 'index.html'])
assert.ok(lstatSync(new URL('assets', root)).isDirectory())
assert.deepEqual(readdirSync(new URL('assets', root)).map(name => 'assets/' + name).sort(), assets.sort())
for (const file of ['index.html', ...assets]) {
  const entry = lstatSync(new URL(file, root))
  assert.ok(entry.isFile() && entry.nlink === 1 && entry.size > 0, file)
}
const domain = readFileSync(new URL('./CNAME', import.meta.url), 'utf8').trim()
assert.match(domain, /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/)
assert.ok(entry.includes(domain), 'Missing public domain in reader')
for (const base of ['https://' + domain + '/', 'https://mbaldwinsmith.github.io/empyreum/']) {
  for (const [, asset] of html.matchAll(/(?:src|href)="([^"]*assets\/index-[^"]+)"/g)) {
    const resolved = new URL(asset, base + '?view=all')
    assert.ok(assets.some(path => resolved.href === base + path), resolved.href)
  }
}
console.log('Verified preview files, custom domain and project paths.')
