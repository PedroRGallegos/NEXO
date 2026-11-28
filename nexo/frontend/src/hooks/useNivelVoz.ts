import { useEffect, type RefObject } from 'react'
import type { GeneradorVoz } from '../voz'

const INTERVALO_MS = 1000 / 30

/** Lleva el nivel de la voz simulada a la variable CSS `--voz` (0..1) del elemento, sin re-renderizar React.
    Solo hay bucle mientras `activo` es true; con movimiento reducido o pestaña oculta no anima. */
export function useNivelVoz(elemento: RefObject<HTMLElement | SVGElement | null>, voz: GeneradorVoz | undefined, activo: boolean) {
  useEffect(() => {
    const nodo = elemento.current
    if (!nodo || !voz) return
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!activo || reducido) {
      nodo.style.setProperty('--voz', '0')
      return
    }
    let cuadro = 0
    let ultimo = 0
    const bucle = (ahora: number) => {
      cuadro = window.requestAnimationFrame(bucle)
      if (document.visibilityState !== 'visible' || (ultimo && ahora - ultimo < INTERVALO_MS - 2)) return
      const dt = Math.min(0.05, ultimo ? (ahora - ultimo) / 1000 : 0.016)
      ultimo = ahora
      nodo.style.setProperty('--voz', voz.avanzar(dt).toFixed(3))
    }
    cuadro = window.requestAnimationFrame(bucle)
    return () => {
      window.cancelAnimationFrame(cuadro)
      nodo.style.setProperty('--voz', '0')
    }
  }, [elemento, voz, activo])
}
