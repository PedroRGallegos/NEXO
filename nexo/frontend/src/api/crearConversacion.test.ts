import { describe, expect, it } from 'vitest'
import { crearConModelo } from './crearConversacion'
import type { Conversacion } from './tipos'

const conv = (modelo: string): Conversacion => ({ id: 'c1', modelo, mensajes: [], tokens_estimados: 0, limite_tokens: 500 })

function clienteFalso(opciones: { fallaCambio?: boolean } = {}) {
  const llamadas: string[] = []
  return {
    llamadas,
    crear: async () => { llamadas.push('crear'); return conv('reglas') },
    cambiarModelo: async (_id: string, modelo: string) => {
      llamadas.push(`cambiar:${modelo}`)
      if (opciones.fallaCambio) throw new Error('modelo_no_disponible')
      return conv(modelo)
    },
  }
}

describe('crearConModelo', () => {
  it('conserva el modelo elegido (p. ej. tras /limpiar con Ultron)', async () => {
    const cliente = clienteFalso()
    const { conversacion, error } = await crearConModelo(cliente, 'llm')
    expect(conversacion.modelo).toBe('llm')
    expect(error).toBeUndefined()
    expect(cliente.llamadas).toEqual(['crear', 'cambiar:llm'])
  })

  it('no hace un cambio innecesario si ya es el modelo por defecto', async () => {
    const cliente = clienteFalso()
    expect((await crearConModelo(cliente, 'reglas')).conversacion.modelo).toBe('reglas')
    expect(cliente.llamadas).toEqual(['crear'])
  })

  it('sin modelo pedido usa el del servidor', async () => {
    const cliente = clienteFalso()
    expect((await crearConModelo(cliente)).conversacion.modelo).toBe('reglas')
    expect(cliente.llamadas).toEqual(['crear'])
  })

  it('si el cambio falla devuelve la conversación nueva y el error', async () => {
    const { conversacion, error } = await crearConModelo(clienteFalso({ fallaCambio: true }), 'llm')
    expect(conversacion.modelo).toBe('reglas')
    expect(error).toBeInstanceOf(Error)
  })
})
