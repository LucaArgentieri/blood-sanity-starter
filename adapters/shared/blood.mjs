// Runs the Blood module. Every provider adapter uses this.
export function loadSite(bytes) {
  const module = new WebAssembly.Module(bytes)

  return function handle(request) {
    // A new instance per request: an instance must be discarded after a trap.
    const { exports: wasm } = new WebAssembly.Instance(module, {})
    wasm.__wasm_call_ctors?.()

    const alloc = (size) => {
      const pointer = wasm.blood_alloc(size, 16) >>> 0
      if (!pointer) throw new Error('Allocation failed')
      return pointer
    }
    const input = new TextEncoder().encode(JSON.stringify(request))
    const inputPointer = alloc(input.length)
    new Uint8Array(wasm.memory.buffer).set(input, inputPointer)

    const call = (size) => {
      const pointer = alloc(size)
      const length = wasm.handle(inputPointer, input.length, pointer, size) >>> 0
      return { pointer, length }
    }
    let size = 65536
    let result = call(size)
    if (result.length > size) {
      size = result.length
      result = call(size)
    }
    if (!result.length) throw new Error('Invalid request')

    const output = new Uint8Array(wasm.memory.buffer, result.pointer, result.length)
    return JSON.parse(new TextDecoder('utf-8', { ignoreBOM: true }).decode(output))
  }
}
