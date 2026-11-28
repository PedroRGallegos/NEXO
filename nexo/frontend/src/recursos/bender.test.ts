import { describe, expect, it } from 'vitest'
import { leerCache, pedirImagenBender, validarImagen } from './bender'

const IMAGEN = 'https://cdn.futuramaapi.com/img/robot/bender-bending-rodr_guez.webp'

function almacenFalso() {
  const datos = new Map<string, string>()
  return { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v), datos }
}

const respuesta = (cuerpo: unknown, ok = true) =>
  (async () => ({ ok, json: async () => cuerpo })) as unknown as typeof fetch

describe('validarImagen', () => {
  it('acepta solo https del CDN de la API', () => {
    expect(validarImagen({ image: IMAGEN, name: 'Bender Bending Rodríguez' })).toEqual({ url: IMAGEN, nombre: 'Bender Bending Rodríguez' })
    expect(validarImagen({ image: 'http://cdn.futuramaapi.com/x.webp' })).toBeNull()
    expect(validarImagen({ image: 'https://malicioso.example/x.webp' })).toBeNull()
    expect(validarImagen({ image: 'javascript:alert(1)' })).toBeNull()
    expect(validarImagen(null)).toBeNull()
  })
})

describe('pedirImagenBender', () => {
  it('guarda en caché y no vuelve a pedir dentro de la semana', async () => {
    const almacen = almacenFalso()
    let llamadas = 0
    const pedir = (async () => { llamadas++; return { ok: true, json: async () => ({ image: IMAGEN, name: 'Bender' }) } }) as unknown as typeof fetch
    expect((await pedirImagenBender(pedir, almacen, 1000))?.url).toBe(IMAGEN)
    expect((await pedirImagenBender(pedir, almacen, 2000))?.url).toBe(IMAGEN)
    expect(llamadas).toBe(1)
    expect(leerCache(almacen, 1000 + 8 * 24 * 3600 * 1000)).toBeNull() // caducada a los 8 días
  })

  it('devuelve null si la API falla o responde algo no válido', async () => {
    expect(await pedirImagenBender(respuesta({}, false), almacenFalso())).toBeNull()
    expect(await pedirImagenBender(respuesta({ image: 'https://otro.example/a.png' }), almacenFalso())).toBeNull()
    const rota = (async () => { throw new Error('sin red') }) as unknown as typeof fetch
    expect(await pedirImagenBender(rota, almacenFalso())).toBeNull()
  })

  it('funciona sin almacenamiento', async () => {
    expect((await pedirImagenBender(respuesta({ image: IMAGEN }), null))?.url).toBe(IMAGEN)
  })
})
