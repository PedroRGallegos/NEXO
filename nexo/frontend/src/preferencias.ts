/* Preferencias del navegador: último modelo elegido y lectura en voz alta. localStorage puede no existir o
   lanzar excepciones (modo privado, almacenamiento bloqueado o lleno): ningún fallo llega a la interfaz. */

export interface Almacen {
  getItem(clave: string): string | null
  setItem(clave: string, valor: string): void
  removeItem(clave: string): void
}

export const CLAVE_MODELO = 'nexo.modelo'
export const CLAVE_VOZ = 'nexo.voz'
const MODELO_VALIDO = /^[a-z0-9_-]{1,40}$/i

/** localStorage si se puede usar; si no, undefined. */
export function almacenNavegador(): Almacen | undefined {
  try {
    return globalThis.localStorage ?? undefined
  } catch {
    return undefined
  }
}

function leer(clave: string, almacen: Almacen | undefined): string | null {
  try {
    return almacen?.getItem(clave) ?? null
  } catch {
    return null
  }
}

function escribir(clave: string, valor: string | null, almacen: Almacen | undefined): void {
  try {
    if (valor === null) almacen?.removeItem(clave)
    else almacen?.setItem(clave, valor)
  } catch {
    /* sin almacenamiento: la preferencia dura solo esta sesión */
  }
}

/** Último modelo elegido con éxito, o null si no hay (o lo guardado no parece un id de modelo). */
export function leerModeloGuardado(almacen = almacenNavegador()): string | null {
  const valor = leer(CLAVE_MODELO, almacen)
  return valor && MODELO_VALIDO.test(valor) ? valor : null
}

export function guardarModelo(modelo: string, almacen = almacenNavegador()): void {
  if (MODELO_VALIDO.test(modelo)) escribir(CLAVE_MODELO, modelo, almacen)
}

export function olvidarModelo(almacen = almacenNavegador()): void {
  escribir(CLAVE_MODELO, null, almacen)
}

/** Lectura en voz alta: desactivada salvo que el usuario la haya activado. */
export function leerVozActiva(almacen = almacenNavegador()): boolean {
  return leer(CLAVE_VOZ, almacen) === '1'
}

export function guardarVozActiva(activa: boolean, almacen = almacenNavegador()): void {
  escribir(CLAVE_VOZ, activa ? '1' : '0', almacen)
}
