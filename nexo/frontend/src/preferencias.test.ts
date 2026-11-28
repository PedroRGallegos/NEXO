import { describe, expect, it } from 'vitest'
import {
  CLAVE_MODELO, guardarModelo, guardarVozActiva, leerModeloGuardado, leerVozActiva, olvidarModelo, type Almacen,
} from './preferencias'

function almacenFalso(inicial: Record<string, string> = {}): Almacen & { datos: Record<string, string> } {
  const datos = { ...inicial }
  return {
    datos,
    getItem: (k) => (k in datos ? datos[k] : null),
    setItem: (k, v) => { datos[k] = v },
    removeItem: (k) => { delete datos[k] },
  }
}

const roto: Almacen = {
  getItem: () => { throw new Error('SecurityError') },
  setItem: () => { throw new Error('QuotaExceededError') },
  removeItem: () => { throw new Error('SecurityError') },
}

describe('modelo guardado', () => {
  it('guarda y recupera el último modelo elegido', () => {
    const a = almacenFalso()
    expect(leerModeloGuardado(a)).toBeNull()
    guardarModelo('llm', a)
    expect(leerModeloGuardado(a)).toBe('llm')
    guardarModelo('eco', a)
    expect(leerModeloGuardado(a)).toBe('eco')
  })

  it('olvida el modelo', () => {
    const a = almacenFalso({ [CLAVE_MODELO]: 'reglas' })
    olvidarModelo(a)
    expect(leerModeloGuardado(a)).toBeNull()
  })

  it('ignora valores que no son un id de modelo', () => {
    expect(leerModeloGuardado(almacenFalso({ [CLAVE_MODELO]: '<script>' }))).toBeNull()
    expect(leerModeloGuardado(almacenFalso({ [CLAVE_MODELO]: '' }))).toBeNull()
    const a = almacenFalso()
    guardarModelo('../x', a)
    expect(a.datos).toEqual({})
  })

  it('no falla si el almacenamiento lanza excepciones o no existe', () => {
    expect(() => guardarModelo('llm', roto)).not.toThrow()
    expect(() => olvidarModelo(roto)).not.toThrow()
    expect(leerModeloGuardado(roto)).toBeNull()
  })
})

describe('voz activa', () => {
  it('está desactivada por defecto y recuerda el cambio', () => {
    const a = almacenFalso()
    expect(leerVozActiva(a)).toBe(false)
    guardarVozActiva(true, a)
    expect(leerVozActiva(a)).toBe(true)
    guardarVozActiva(false, a)
    expect(leerVozActiva(a)).toBe(false)
  })

  it('sin almacenamiento queda desactivada', () => {
    expect(leerVozActiva(roto)).toBe(false)
    expect(() => guardarVozActiva(true, roto)).not.toThrow()
  })
})
