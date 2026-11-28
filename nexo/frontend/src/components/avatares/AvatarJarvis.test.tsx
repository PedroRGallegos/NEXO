// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { contextoFalso, simularNavegador } from '../../test/entorno'
import { GeneradorVoz } from '../../voz'
import AvatarJarvis from './AvatarJarvis'

describe('AvatarJarvis', () => {
  it('renderiza la esfera de JARVIS con su etiqueta accesible aunque no haya canvas', () => {
    const { getContext } = simularNavegador({ contexto: null })
    const { container } = render(<AvatarJarvis estado="espera" voz={new GeneradorVoz()} />)
    const esfera = screen.getByRole('img', { name: 'Esfera holográfica de JARVIS en reposo' })
    expect(esfera.tagName).toBe('CANVAS')
    expect(getContext).toHaveBeenCalledWith('2d')
    // La paleta de JARVIS lleva resplandor: segundo canvas decorativo, oculto a lectores de pantalla.
    expect(container.querySelector('canvas.esfera-jarvis__resplandor')?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('.avatar-jarvis--espera')).not.toBeNull()
  })

  it('con un contexto 2D monta y desmonta sin errores y la etiqueta sigue al estado', () => {
    simularNavegador({ contexto: contextoFalso() })
    const voz = new GeneradorVoz()
    const { rerender, unmount, container } = render(<AvatarJarvis estado="pensando" voz={voz} />)
    expect(screen.getByRole('img', { name: 'Esfera holográfica de JARVIS analizando la petición' })).toBeTruthy()
    rerender(<AvatarJarvis estado="hablando" voz={voz} />)
    expect(screen.getByRole('img', { name: 'Esfera holográfica de JARVIS respondiendo' })).toBeTruthy()
    expect(container.querySelector('.avatar-jarvis--hablando')).not.toBeNull()
    expect(() => unmount()).not.toThrow()
  })

  it('con movimiento reducido no programa animación', () => {
    simularNavegador({ contexto: contextoFalso(), movimientoReducido: true })
    render(<AvatarJarvis estado="espera" voz={new GeneradorVoz()} />)
    expect(window.requestAnimationFrame).not.toHaveBeenCalled()
  })
})
