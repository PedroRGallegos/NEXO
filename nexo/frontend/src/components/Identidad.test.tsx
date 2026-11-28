// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import '../test/entorno'
import { Composer } from './Composer'
import { Mensaje } from './Mensaje'

describe('Composer', () => {
  it('nombra al personaje activo en el placeholder y en la etiqueta accesible', () => {
    render(<Composer deshabilitado={false} enviando={false} onEnviar={() => {}} personaje="JARVIS" />)
    const campo = screen.getByLabelText('Mensaje para JARVIS')
    expect(campo.getAttribute('placeholder')).toBe('Introduce un comando para JARVIS…')
  })
})

describe('Mensaje', () => {
  const respuesta = { rol: 'asistente' as const, contenido: 'Hola', fecha: '2026-01-01T00:00:00Z', modelo: 'eco' }

  it('firma la respuesta con su autor y marca su identidad', () => {
    const { container } = render(<Mensaje mensaje={respuesta} autor="BENDER" idAutor="eco" ajeno />)
    expect(screen.getByText('BENDER')).toBeTruthy()
    const articulo = container.querySelector('article')!
    expect(articulo.dataset.autor).toBe('eco')
    expect(articulo.classList.contains('mensaje--ajeno')).toBe(true)
  })

  it('los mensajes del operador no llevan identidad de autor', () => {
    const { container } = render(<Mensaje mensaje={{ rol: 'usuario', contenido: 'hola', fecha: '' }} autor="BENDER" idAutor="eco" ajeno />)
    const articulo = container.querySelector('article')!
    expect(articulo.dataset.autor).toBeUndefined()
    expect(articulo.classList.contains('mensaje--ajeno')).toBe(false)
    expect(screen.getByText('operador')).toBeTruthy()
  })
})
