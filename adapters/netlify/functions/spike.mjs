// Phase 0: runs the Blood module inside a Netlify Function.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const started = performance.now()
const module = new WebAssembly.Module(readFileSync(join(process.cwd(), 'build/spike.wasm')))
const loadMs = performance.now() - started

function render(data) {
  // A new instance per request: an instance must be discarded after a trap.
  const { exports: wasm } = new WebAssembly.Instance(module, {})
  wasm.__wasm_call_ctors?.()

  const input = new TextEncoder().encode(JSON.stringify(data))
  const size = 16384
  const inPtr = wasm.blood_alloc(input.length, 16) >>> 0
  const outPtr = wasm.blood_alloc(size, 16) >>> 0
  if (!inPtr || !outPtr) throw new Error('Allocation failed')
  new Uint8Array(wasm.memory.buffer).set(input, inPtr)

  const length = wasm.render(inPtr, input.length, outPtr, size) >>> 0
  if (length === 0 || length > size) throw new Error('Render failed')
  return new TextDecoder().decode(new Uint8Array(wasm.memory.buffer, outPtr, length))
}

export default async (request) => {
  const title = new URL(request.url).searchParams.get('title') ?? 'Hello from Blood'
  const before = performance.now()
  const html = render({ title: title.slice(0, 200) })

  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'server-timing': `load;dur=${loadMs.toFixed(2)}, render;dur=${(performance.now() - before).toFixed(2)}`,
    },
  })
}

export const config = { path: '/spike' }
