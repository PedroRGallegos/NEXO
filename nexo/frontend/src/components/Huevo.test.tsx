// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '../test/entorno'
import { Huevo } from './Huevo'

describe('Huevo (sorpresa de Fernando Alonso)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('muestra el lema y la tira animada de Australia 2006', () => {
    const { container } = render(<Huevo tipo="victoria" onTerminar={() => {}} />)
    expect(screen.getByRole('dialog', { name: 'Sorpresa: Fernando Alonso' })).toBeTruthy()
    expect(screen.getByText('Siempre se puede ganar')).toBeTruthy()
    expect(screen.getByText('Fernando Alonso · Australia 2006')).toBeTruthy()
    const tira = screen.getByRole('img') as HTMLImageElement
    expect(tira.className).toContain('huevo__tira')
    expect(tira.getAttribute('src')).toBe('/sorpresas/alonso-australia-2006.webp')
    expect(container.querySelector('.huevo__foto--animada')).not.toBeNull()
  })

  it('si la tira no carga usa la foto de respaldo y cambia el subtítulo', () => {
    const { container } = render(<Huevo tipo="victoria" onTerminar={() => {}} />)
    fireEvent.error(screen.getByRole('img'))
    const foto = screen.getByRole('img', { name: 'Fernando Alonso' }) as HTMLImageElement
    expect(foto.getAttribute('src')).toBe('/sorpresas/fernando-alonso.jpg')
    expect(container.querySelector('.huevo__tira')).toBeNull()
    expect(container.querySelector('.huevo__foto--animada')).toBeNull()
    expect(container.querySelector('.huevo__sub')?.textContent).toBe('Fernando Alonso')
    expect(screen.getByText('Siempre se puede ganar')).toBeTruthy()
  })

  it('se cierra con el botón (una sola vez)', () => {
    const onTerminar = vi.fn()
    render(<Huevo tipo="victoria" onTerminar={onTerminar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sorpresa' }))
    expect(onTerminar).toHaveBeenCalledTimes(1)
  })

  it('se cierra con un clic en cualquier parte', () => {
    const onTerminar = vi.fn()
    render(<Huevo tipo="victoria" onTerminar={onTerminar} />)
    fireEvent.click(screen.getByText('Siempre se puede ganar'))
    expect(onTerminar).toHaveBeenCalledTimes(1)
  })

  it('se cierra sola tras su duración y no después de desmontarse', () => {
    vi.useFakeTimers()
    const onTerminar = vi.fn()
    const { unmount } = render(<Huevo tipo="victoria" onTerminar={onTerminar} />)
    vi.advanceTimersByTime(5599)
    expect(onTerminar).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(onTerminar).toHaveBeenCalledTimes(1)

    const otro = vi.fn()
    unmount()
    render(<Huevo tipo="victoria" onTerminar={otro} />).unmount()
    vi.advanceTimersByTime(10000)
    expect(otro).not.toHaveBeenCalled()
  })
})
