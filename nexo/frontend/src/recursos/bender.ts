/* Imagen de Bender desde Futurama API (https://futuramaapi.com, código Apache-2.0; verificado el 28/11/2026:
   GET /api/characters/16 devuelve un campo `image` en cdn.futuramaapi.com, ~12 KB webp, sin poses ni GIF).
   La imagen es © 20th Television / Disney: no se copia al repositorio, se enlaza con crédito visible.
   Se pide como mucho una vez por semana (caché en localStorage) y una vez por carga de página (promesa en memoria).
   Si falla, el avatar SVG original sigue funcionando: la imagen es solo un complemento. */

export const URL_API_BENDER = 'https://futuramaapi.com/api/characters/16'
export const CREDITO_BENDER = 'Imagen vía futuramaapi.com · Futurama © 20th Television'
const CLAVE = 'nexo.bender.imagen.v1'
const VIGENCIA_MS = 7 * 24 * 3600 * 1000
const TIEMPO_MAXIMO_MS = 4000
const HOST_PERMITIDO = 'cdn.futuramaapi.com'

export interface ImagenBender {
  url: string
  nombre: string
}

interface Almacen {
  getItem(clave: string): string | null
  setItem(clave: string, valor: string): void
}

/** Solo se aceptan imágenes https del CDN de la API: cualquier otra cosa se descarta. */
export function validarImagen(datos: unknown): ImagenBender | null {
  if (!datos || typeof datos !== 'object') return null
  const { image, name } = datos as { image?: unknown; name?: unknown }
  if (typeof image !== 'string') return null
  try {
    const url = new URL(image)
    if (url.protocol !== 'https:' || url.hostname !== HOST_PERMITIDO) return null
  } catch {
    return null
  }
  return { url: image, nombre: typeof name === 'string' && name ? name : 'Bender' }
}

function almacenSeguro(): Almacen | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function leerCache(almacen: Almacen | null, ahora: number): ImagenBender | null {
  try {
    const crudo = almacen?.getItem(CLAVE)
    if (!crudo) return null
    const { guardada, imagen } = JSON.parse(crudo) as { guardada: number; imagen: unknown }
    if (typeof guardada !== 'number' || ahora - guardada > VIGENCIA_MS) return null
    return validarImagen({ image: (imagen as ImagenBender)?.url, name: (imagen as ImagenBender)?.nombre })
  } catch {
    return null
  }
}

export async function pedirImagenBender(
  pedir: typeof fetch = fetch,
  almacen: Almacen | null = almacenSeguro(),
  ahora = Date.now(),
): Promise<ImagenBender | null> {
  const cacheada = leerCache(almacen, ahora)
  if (cacheada) return cacheada
  const control = new AbortController()
  const corte = setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS)
  try {
    const respuesta = await pedir(URL_API_BENDER, { signal: control.signal })
    if (!respuesta.ok) return null
    const imagen = validarImagen(await respuesta.json())
    if (imagen) {
      try {
        almacen?.setItem(CLAVE, JSON.stringify({ guardada: ahora, imagen }))
      } catch {
        /* sin almacenamiento: se volverá a pedir en la próxima carga */
      }
    }
    return imagen
  } catch {
    return null
  } finally {
    clearTimeout(corte)
  }
}

let enCurso: Promise<ImagenBender | null> | null = null

/** Una sola petición por carga de página, compartida por todos los montajes del avatar. */
export function imagenBender(): Promise<ImagenBender | null> {
  enCurso ??= pedirImagenBender()
  return enCurso
}
