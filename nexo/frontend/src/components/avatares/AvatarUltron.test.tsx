// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { simularNavegador } from '../../test/entorno'
import { GeneradorVoz } from '../../voz'
import AvatarUltron, { CREDITO_ULTRON } from './AvatarUltron'

describe('AvatarUltron', () => {
  beforeEach(() => {
    simularNavegador()
  })

  it('con la foto muestra el fotograma del UCM y el crédito', () => {
    const { container } = render(<AvatarUltron estado="espera" voz={new GeneradorVoz()} />)
    const foto = container.querySelector('.ultron-foto img')
    expect(foto?.getAttribute('src')).toBe('/ultron/ultron-ucm.webp')
    expect(screen.getByText(CREDITO_ULTRON)).toBeTruthy()
    expect(container.querySelector('.centinela')).toBeNull()
  })

  it('si la foto falla muestra el núcleo centinela y oculta el crédito', () => {
    const { container } = render(<AvatarUltron estado="espera" voz={new GeneradorVoz()} />)
    fireEvent.error(container.querySelector('.ultron-foto img')!)
    expect(container.querySelector('.centinela')).not.toBeNull()
    expect(container.querySelector('.ultron-foto')).toBeNull()
    expect(screen.queryByText(CREDITO_ULTRON)).toBeNull()
  })

  it('la etiqueta accesible refleja el estado', () => {
    const voz = new GeneradorVoz()
    const { rerender } = render(<AvatarUltron estado="espera" voz={voz} />)
    expect(screen.getByRole('img', { name: 'ULTRON en vigilancia' }).className).toContain('ultron--espera')
    rerender(<AvatarUltron estado="pensando" voz={voz} />)
    expect(screen.getByRole('img', { name: 'ULTRON computando' }).className).toContain('ultron--pensando')
    rerender(<AvatarUltron estado="hablando" voz={voz} />)
    expect(screen.getByRole('img', { name: 'ULTRON transmitiendo' }).className).toContain('ultron--hablando')
  })
})
