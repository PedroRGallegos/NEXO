/* Lectura en voz alta real (Web Speech API, speechSynthesis), opcional y desactivada por defecto.
   Es independiente de la «voz simulada» de voz.ts, que sigue moviendo la boca o la esfera al ritmo del texto.
   Aquí solo hay lógica pura; el navegador se inyecta para poder probarla sin él. */
import { aTextoPlano } from './formato'
import { separarImagen } from './imagenes'
import type { Mensaje } from './api/tipos'
import type { IdTema } from './temas'

export interface ParametrosVoz {
  /** Velocidad (1 = normal). */
  rate: number
  /** Tono (1 = normal; menos es más grave). */
  pitch: number
}

/** Cada personaje habla a su manera: Bender deprisa y algo agudo, JARVIS tranquilo, Ultron grave. */
export const PARAMETROS_VOZ: Record<IdTema, ParametrosVoz> = {
  general: { rate: 1, pitch: 1 },
  eco: { rate: 1.18, pitch: 1.15 },
  reglas: { rate: 0.94, pitch: 0.95 },
  llm: { rate: 0.9, pitch: 0.55 },
}

export const MAX_CARACTERES_FRASE = 200
const MAX_CARACTERES_LECTURA = 2500

/** Texto que se dice: sin la marca de imagen ni Markdown, sin viñetas ni enlaces largos. */
export function textoParaLeer(contenido: string): string {
  const { texto } = separarImagen(contenido)
  return aTextoPlano(texto)
    .replace(/\[\[[^\]]*\]\]/g, ' ') // cualquier otra marca [[...]]
    .replace(/https?:\/\/\S+/g, 'enlace')
    .replace(/^\s*(?:•|>+)\s*/gm, '') // viñetas y citas
    .replace(/[`#|~]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_CARACTERES_LECTURA)
}

/** Parte el texto en frases cortas: Chrome corta los enunciados largos a los ~15 s. */
export function trocearFrases(texto: string, max = MAX_CARACTERES_FRASE): string[] {
  const frases = texto.match(/[^.!?…]+[.!?…]*\s*/g) ?? []
  const trozos: string[] = []
  let actual = ''
  const cerrar = () => {
    if (actual.trim()) trozos.push(actual.trim())
    actual = ''
  }
  for (const frase of frases) {
    if ((actual + frase).length <= max) {
      actual += frase
      continue
    }
    cerrar()
    if (frase.length <= max) {
      actual = frase
      continue
    }
    for (const palabra of frase.split(/\s+/)) {
      if (actual && (actual + ' ' + palabra).length > max) cerrar()
      actual = actual ? `${actual} ${palabra}` : palabra.slice(0, max)
    }
  }
  cerrar()
  return trozos
}

export interface VozDisponible {
  lang: string
  name: string
}

/** Voz en español de España si la hay; si no, cualquier español; si no, ninguna (la del sistema con lang es-ES). */
export function elegirVoz<V extends VozDisponible>(voces: readonly V[]): V | null {
  const idioma = (v: V) => v.lang.replace('_', '-').toLowerCase()
  return voces.find((v) => idioma(v) === 'es-es') ?? voces.find((v) => idioma(v).startsWith('es')) ?? null
}

export interface EstadoLectura {
  conversacionId: string | null
  enviando: boolean
  activa: boolean
  ultimo?: Pick<Mensaje, 'rol' | 'parcial'>
}

/** Qué hacer al cambiar el estado: leer la respuesta que acaba de terminar, callar o nada.
    `idEnvio` es la conversación en la que empezó el último envío: si el usuario cambió de conversación
    mientras llegaba la respuesta, no se lee la de la otra. */
export function decidirLectura(antes: EstadoLectura, ahora: EstadoLectura, idEnvio: string | null): 'leer' | 'callar' | null {
  if (antes.activa && !ahora.activa) return 'callar'
  if (antes.conversacionId !== ahora.conversacionId) return 'callar'
  if (ahora.enviando && !antes.enviando) return 'callar'
  const termino = antes.enviando && !ahora.enviando
  if (termino && ahora.activa && idEnvio === ahora.conversacionId && ahora.ultimo?.rol === 'asistente' && !ahora.ultimo.parcial) return 'leer'
  return null
}

/* --- Envoltorio del navegador ---------------------------------------------------------------------- */

export interface Enunciado {
  text: string
  lang: string
  rate: number
  pitch: number
  voice: SpeechSynthesisVoice | null
}

export interface Sintetizador {
  speak(enunciado: Enunciado): void
  cancel(): void
  getVoices(): SpeechSynthesisVoice[]
}

export class Locutor {
  constructor(
    private readonly sintetizador: Sintetizador,
    private readonly crearEnunciado: (texto: string) => Enunciado,
  ) {}

  /** Lee una respuesta con la voz del personaje; corta lo que se estuviera diciendo. Devuelve las frases encoladas. */
  leer(contenido: string, tema: IdTema): number {
    this.callar()
    const frases = trocearFrases(textoParaLeer(contenido))
    const voz = elegirVoz(this.sintetizador.getVoices())
    const { rate, pitch } = PARAMETROS_VOZ[tema]
    for (const frase of frases) {
      const enunciado = this.crearEnunciado(frase)
      enunciado.lang = voz?.lang ?? 'es-ES'
      enunciado.voice = voz
      enunciado.rate = rate
      enunciado.pitch = pitch
      this.sintetizador.speak(enunciado)
    }
    return frases.length
  }

  callar(): void {
    this.sintetizador.cancel()
  }
}

/** Locutor del navegador, o null si no hay síntesis de voz (el botón no se muestra). */
export function crearLocutorNavegador(entorno: typeof globalThis = globalThis): Locutor | null {
  try {
    const sintesis = entorno.speechSynthesis
    const Clase = entorno.SpeechSynthesisUtterance
    if (!sintesis || typeof Clase !== 'function') return null
    return new Locutor(sintesis as unknown as Sintetizador, (texto) => new Clase(texto))
  } catch {
    return null
  }
}
