import { describe, expect, it } from 'vitest'
import { TEMAS, temaDeMensaje, temaDeModelo } from './temas'

describe('temaDeMensaje', () => {
  it('firma con el modelo que generó el mensaje, no con el actual', () => {
    expect(temaDeMensaje({ modelo: 'eco' }, 'llm').personaje).toBe('BENDER')
    expect(temaDeMensaje({ modelo: 'reglas' }, 'eco').personaje).toBe('JARVIS')
  })

  it('sin modelo (datos antiguos) usa el modelo actual de la conversación', () => {
    expect(temaDeMensaje({}, 'llm').personaje).toBe('ULTRON')
    expect(temaDeMensaje({ modelo: null }, 'reglas').personaje).toBe('JARVIS')
    expect(temaDeMensaje({ modelo: null }, null).id).toBe('general')
  })
})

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
