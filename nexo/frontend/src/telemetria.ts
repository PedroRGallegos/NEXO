/** Medidas reales de la última respuesta, tomadas en el navegador (no son datos del proveedor). */
export interface Telemetria {
  /** Milisegundos hasta el primer fragmento de texto (null si no llegó texto). */
  primerFragmentoMs: number | null
  totalMs: number
  caracteres: number
  /** Caracteres por segundo desde el primer fragmento hasta el final (null si no se puede calcular). */
  caracteresPorSegundo: number | null
}

export class MedidorRespuesta {
  private inicio: number | null = null
  private primero: number | null = null

  get activo(): boolean {
    return this.inicio !== null
  }

  iniciar(ahora: number): void {
    this.inicio = ahora
    this.primero = null
  }

  fragmento(ahora: number): void {
    if (this.inicio !== null && this.primero === null) this.primero = ahora
  }

  /** Cierra la medida; devuelve null si no había ninguna en curso. */
  terminar(ahora: number, caracteres: number): Telemetria | null {
    if (this.inicio === null) return null
    const inicio = this.inicio
    const primero = this.primero
    this.inicio = null
    this.primero = null
    const emision = primero === null ? 0 : ahora - primero
    return {
      primerFragmentoMs: primero === null ? null : Math.round(primero - inicio),
      totalMs: Math.round(ahora - inicio),
      caracteres,
      caracteresPorSegundo: primero !== null && emision >= 50 && caracteres > 0 ? Math.round((caracteres / emision) * 1000) : null,
    }
  }
}
