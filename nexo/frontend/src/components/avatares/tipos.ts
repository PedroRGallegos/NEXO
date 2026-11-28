import type { EstadoNucleo } from '../../temas'
import type { GeneradorVoz } from '../../voz'

/** Contrato común de los avatares: todos reciben lo mismo y ninguno pide datos al servidor. */
export interface PropsAvatar {
  estado: EstadoNucleo
  /** Voz simulada de la respuesta (sin audio): marca el ritmo de boca, núcleo u ondas. */
  voz: GeneradorVoz
}
