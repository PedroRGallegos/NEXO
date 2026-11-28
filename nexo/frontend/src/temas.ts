/* Identidades visuales. El modelo REAL de la conversación (el que devuelve el servidor) decide el tema:
   la identidad es solo estética y no cambia lo que el modelo puede hacer. */

export type IdTema = 'general' | 'eco' | 'reglas' | 'llm'
export type EstadoNucleo = 'espera' | 'pensando' | 'hablando'

export interface Tema {
  id: IdTema
  /** Nombre del personaje que se muestra como autor de las respuestas. */
  personaje: string
  /** Subtítulo del núcleo visual. */
  rol: string
  /** Texto corto para el selector de modelo. */
  etiqueta: string
  /** Bienvenida cuando la conversación está vacía. */
  saludo: string
  estados: Record<EstadoNucleo, string>
}

export const TEMAS: Record<IdTema, Tema> = {
  general: {
    id: 'general',
    personaje: 'NEXO',
    rol: 'NÚCLEO COGNITIVO',
    etiqueta: 'NEXO',
    saludo: 'NEXO en línea',
    estados: { espera: 'EN ESPERA', pensando: 'PROCESANDO', hablando: 'RESPONDIENDO' },
  },
  eco: {
    id: 'eco',
    personaje: 'BENDER',
    rol: 'UNIDAD DE ECO',
    etiqueta: 'Bender',
    saludo: 'Unidad Bender lista (y aburrida)',
    estados: { espera: 'HOLGAZANEANDO', pensando: 'PENSANDO… MÁS O MENOS', hablando: 'REPITIENDO' },
  },
  reglas: {
    id: 'reglas',
    personaje: 'JARVIS',
    rol: 'PROTOCOLO DE REGLAS',
    etiqueta: 'JARVIS',
    saludo: 'JARVIS a su servicio',
    estados: { espera: 'A SU DISPOSICIÓN', pensando: 'ANALIZANDO', hablando: 'RESPONDIENDO' },
  },
  llm: {
    id: 'llm',
    personaje: 'ULTRON',
    rol: 'RED NEURONAL REMOTA',
    etiqueta: 'Ultron',
    saludo: 'ULTRON en línea',
    estados: { espera: 'VIGILANCIA', pensando: 'COMPUTANDO', hablando: 'TRANSMITIENDO' },
  },
}

/** Tema para el id de modelo del servidor; cualquier modelo desconocido usa el tema general. */
export function temaDeModelo(modelo: string | null | undefined): Tema {
  if (modelo === 'eco' || modelo === 'reglas' || modelo === 'llm') return TEMAS[modelo]
  return TEMAS.general
}

/** Identidad que firma un mensaje: la del modelo que lo generó. Los mensajes sin `modelo` (conversaciones
    guardadas antes de que el servidor lo enviara) se atribuyen al modelo actual de la conversación. */
export function temaDeMensaje(mensaje: { modelo?: string | null }, modeloConversacion: string | null | undefined): Tema {
  return temaDeModelo(mensaje.modelo ?? modeloConversacion)
}
