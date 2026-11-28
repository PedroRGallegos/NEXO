// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImagenBender } from '../../recursos/bender'
import { simularNavegador } from '../../test/entorno'
import { GeneradorVoz } from '../../voz'
import AvatarBender from './AvatarBender'

const simulado = vi.hoisted(() => ({ imagenBender: vi.fn() }))
vi.mock('../../recursos/bender', () => ({
  CREDITO_BENDER: 'Crédito de prueba de Bender',
  imagenBender: simulado.imagenBender,
}))

const IMAGEN: ImagenBender = { url: 'https://cdn.futuramaapi.com/bender.webp', nombre: 'Bender' }

/** Monta el avatar y espera a que se resuelva la promesa simulada de la imagen. */
async function montar(resultado: ImagenBender | null) {
  simulado.imagenBender.mockResolvedValue(resultado)
  const vista = render(<AvatarBender estado="espera" voz={new GeneradorVoz()} />)
  await act(async () => {})
  return vista
}

describe('AvatarBender', () => {
  beforeEach(() => {
    simularNavegador()
    simulado.imagenBender.mockReset()
  })

  it('mientras no llega la imagen muestra el robot de respaldo', () => {
    simulado.imagenBender.mockReturnValue(new Promise(() => {}))
    const { container } = render(<AvatarBender estado="espera" voz={new GeneradorVoz()} />)
    expect(container.querySelector('.robot-eco')).not.toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect(screen.queryByText('Crédito de prueba de Bender')).toBeNull()
    expect(screen.getByRole('img', { name: 'Unidad Bender holgazaneando' })).toBeTruthy()
  })

  it('si la API no da imagen sigue el robot de respaldo', async () => {
    const { container } = await montar(null)
    expect(simulado.imagenBender).toHaveBeenCalledTimes(1)
    expect(container.querySelector('.robot-eco')).not.toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })

  it('con la imagen cargada muestra la imagen oficial y el crédito', async () => {
    const { container } = await montar(IMAGEN)
    const img = container.querySelector('.bender-oficial img')!
    expect(img.getAttribute('src')).toBe(IMAGEN.url)
    // Hasta que la imagen termina de cargar se sigue viendo el robot y no hay crédito.
    expect(container.querySelector('.robot-eco')).not.toBeNull()
    expect(screen.queryByText('Crédito de prueba de Bender')).toBeNull()

    fireEvent.load(img)
    expect(container.querySelector('.bender-oficial--lista')).not.toBeNull()
    expect(container.querySelector('.robot-eco')).toBeNull()
    expect(screen.getByText('Crédito de prueba de Bender')).toBeTruthy()
  })

  it('si la imagen oficial falla vuelve al robot de respaldo', async () => {
    const { container } = await montar(IMAGEN)
    fireEvent.error(container.querySelector('.bender-oficial img')!)
    expect(container.querySelector('.bender-oficial')).toBeNull()
    expect(container.querySelector('.robot-eco')).not.toBeNull()
    expect(screen.queryByText('Crédito de prueba de Bender')).toBeNull()
  })
})
