import { describe, expect, it } from 'vitest'
import { TEMAS, temaDeModelo } from './temas'

describe('temaDeModelo', () => {
  it('asigna cada modelo del servidor a su identidad', () => {
    expect(temaDeModelo('eco').personaje).toBe('BENDER')
    expect(temaDeModelo('reglas').personaje).toBe('JARVIS')
    expect(temaDeModelo('llm').personaje).toBe('ULTRON')
  })

  it('usa el tema general si no hay modelo o es desconocido', () => {
    expect(temaDeModelo(null).id).toBe('general')
    expect(temaDeModelo(undefined).id).toBe('general')
    expect(temaDeModelo('otro').id).toBe('general')
  })

  it('cada tema tiene texto para los tres estados del núcleo', () => {
    for (const tema of Object.values(TEMAS)) {
      expect(Object.keys(tema.estados).sort()).toEqual(['espera', 'hablando', 'pensando'])
      for (const texto of Object.values(tema.estados)) expect(texto.length).toBeGreaterThan(0)
    }
  })
})
