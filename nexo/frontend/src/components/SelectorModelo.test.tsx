// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Modelo } from '../api/tipos'
import '../test/entorno'
import { SelectorModelo } from './SelectorModelo'

const MODELOS: Modelo[] = [
  { id: 'eco', nombre: 'Eco', tipo: 'local', disponible: true },
  { id: 'reglas', nombre: 'Reglas', tipo: 'local' },
  { id: 'llm', nombre: 'LLM remoto', tipo: 'remoto', disponible: false, motivo: 'falta la clave' },
]

const opcion = (id: string) => screen.getAllByRole('radio').find((b) => b.textContent?.includes(id))!

describe('SelectorModelo', () => {
  it('muestra una opción radio por modelo y marca solo la actual', () => {
    render(<SelectorModelo modelos={MODELOS} actual="reglas" bloqueado={false} onModelo={() => {}} />)
    expect(screen.getByRole('radiogroup', { name: 'Modelo de la conversación' })).toBeTruthy()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    expect(opcion('reglas').textContent).toContain('JARVIS')
  })

  it('desactiva los modelos no disponibles y explica el motivo', () => {
    render(<SelectorModelo modelos={MODELOS} actual="eco" bloqueado={false} onModelo={() => {}} />)
    expect((opcion('eco') as HTMLButtonElement).disabled).toBe(false)
    expect((opcion('reglas') as HTMLButtonElement).disabled).toBe(false)
    expect((opcion('llm') as HTMLButtonElement).disabled).toBe(true)
    expect(opcion('llm').title).toContain('falta la clave')
  })

  it('mientras está bloqueado solo deja activo el modelo actual', () => {
    render(<SelectorModelo modelos={MODELOS} actual="eco" bloqueado onModelo={() => {}} />)
    expect((opcion('eco') as HTMLButtonElement).disabled).toBe(false)
    expect((opcion('reglas') as HTMLButtonElement).disabled).toBe(true)
    expect((opcion('llm') as HTMLButtonElement).disabled).toBe(true)
  })

  it('al pulsar otro modelo llama a onModelo con su id', async () => {
    const onModelo = vi.fn()
    render(<SelectorModelo modelos={MODELOS} actual="eco" bloqueado={false} onModelo={onModelo} />)
    await userEvent.click(opcion('reglas'))
    expect(onModelo).toHaveBeenCalledTimes(1)
    expect(onModelo).toHaveBeenCalledWith('reglas')
  })

  it('al pulsar el modelo actual o uno desactivado no hace nada', async () => {
    const onModelo = vi.fn()
    render(<SelectorModelo modelos={MODELOS} actual="eco" bloqueado={false} onModelo={onModelo} />)
    await userEvent.click(opcion('eco'))
    await userEvent.click(opcion('llm'))
    expect(onModelo).not.toHaveBeenCalled()
  })

  it('sin modelos muestra el chip de respaldo con el modelo actual', () => {
    const { container, rerender } = render(<SelectorModelo modelos={[]} actual="eco" bloqueado={false} onModelo={() => {}} />)
    expect(screen.queryByRole('radio')).toBeNull()
    expect(container.querySelector('.chip')?.textContent).toBe('modelo · eco')
    rerender(<SelectorModelo modelos={[]} actual={null} bloqueado={false} onModelo={() => {}} />)
    expect(container.querySelector('.chip')?.textContent).toBe('modelo · —')
  })
})
