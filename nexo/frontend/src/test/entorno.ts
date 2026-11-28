/* Utilidades comunes para los tests de componentes (entorno jsdom).
   Cada archivo de test de interfaz empieza con `// @vitest-environment jsdom` e importa este módulo:
   así los tests de lógica pura siguen en el entorno `node` por defecto. */
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Sin `globals` de Vitest, Testing Library no desmonta solo entre tests: se hace aquí.
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** Observador falso (ResizeObserver / IntersectionObserver): registra llamadas y no hace nada más. */
class ObservadorFalso {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
  takeRecords = vi.fn(() => [])
}

/** Contexto 2D falso: cualquier método es una función vacía y cualquier propiedad se puede asignar. */
export function contextoFalso(): CanvasRenderingContext2D {
  const gradiente = { addColorStop: () => {} }
  const propiedades: Record<string | symbol, unknown> = {}
  return new Proxy(propiedades, {
    get(objetivo, clave) {
      if (clave in objetivo) return objetivo[clave]
      if (clave === 'createRadialGradient' || clave === 'createLinearGradient') return () => gradiente
      return () => {}
    },
    set(objetivo, clave, valor) {
      objetivo[clave] = valor
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

/** Completa lo que jsdom no implementa: matchMedia, observadores, requestAnimationFrame y canvas.
    `contexto` decide qué devuelve `getContext('2d')` (null por defecto, como un navegador sin canvas). */
export function simularNavegador({ contexto = null as CanvasRenderingContext2D | null, movimientoReducido = false } = {}) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((consulta: string) => ({
      matches: movimientoReducido && consulta.includes('prefers-reduced-motion'),
      media: consulta,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    })),
  )
  vi.stubGlobal('ResizeObserver', ObservadorFalso)
  vi.stubGlobal('IntersectionObserver', ObservadorFalso)
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contexto as never)
  return { getContext }
}

afterEach(() => {
  vi.unstubAllGlobals()
})
