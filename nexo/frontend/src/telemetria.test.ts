import { describe, expect, it } from 'vitest'
import { MedidorRespuesta } from './telemetria'

describe('MedidorRespuesta', () => {
  it('mide primer fragmento, total y velocidad', () => {
    const m = new MedidorRespuesta()
    m.iniciar(1000)
    m.fragmento(1300)
    m.fragmento(1500) // solo cuenta el primero
    expect(m.terminar(2300, 500)).toEqual({ primerFragmentoMs: 300, totalMs: 1300, caracteres: 500, caracteresPorSegundo: 500 })
    expect(m.activo).toBe(false)
  })

  it('sin texto no inventa latencia ni velocidad', () => {
    const m = new MedidorRespuesta()
    m.iniciar(0)
    expect(m.terminar(800, 0)).toEqual({ primerFragmentoMs: null, totalMs: 800, caracteres: 0, caracteresPorSegundo: null })
  })

  it('no devuelve nada si no había medida en curso', () => {
    expect(new MedidorRespuesta().terminar(10, 5)).toBeNull()
  })

  it('no calcula velocidad con una emisión demasiado corta (respuesta en un único bloque)', () => {
    const m = new MedidorRespuesta()
    m.iniciar(0)
    m.fragmento(100)
    expect(m.terminar(110, 40)?.caracteresPorSegundo).toBeNull()
  })
})
