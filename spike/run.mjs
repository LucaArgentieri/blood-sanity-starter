// Calls the Blood module the way a serverless function would.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const bytes = readFileSync(process.argv[2])
const module = await WebAssembly.compile(bytes)
console.log('size (bytes):', bytes.length)
console.log('imports:', WebAssembly.Module.imports(module))
console.log('exports:', WebAssembly.Module.exports(module).map(e => e.name))

const started = performance.now()
const { exports: wasm } = await WebAssembly.instantiate(module, {})
wasm.__wasm_call_ctors?.()
console.log('instantiate (ms):', (performance.now() - started).toFixed(2))

// The zero-width characters stand in for Sanity stega metadata.
const stega = '\u200B\u200C\u200D\uFEFF'
const input = new TextEncoder().encode(JSON.stringify({ title: `<b>Ciao</b>${stega}` }))
const size = 4096
const inPtr = wasm.blood_alloc(input.length, 16) >>> 0
const outPtr = wasm.blood_alloc(size, 16) >>> 0
assert.ok(inPtr && outPtr, 'allocation failed')
new Uint8Array(wasm.memory.buffer).set(input, inPtr)

const length = wasm.render(inPtr, input.length, outPtr, size) >>> 0
const html = new TextDecoder('utf-8', { ignoreBOM: true })
  .decode(new Uint8Array(wasm.memory.buffer, outPtr, length))
console.log('output:', JSON.stringify(html))

assert.equal(html, `<h1>&lt;b&gt;Ciao&lt;/b&gt;${stega}</h1>`)
console.log('OK: JSON in, HTML out, stega characters preserved')
