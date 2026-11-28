import { describe, expect, it } from 'vitest'
import {
  crearLocutorNavegador, decidirLectura, elegirVoz, Locutor, PARAMETROS_VOZ, textoParaLeer, trocearFrases,
  type Enunciado, type EstadoLectura, type Sintetizador,
} from './habla'

describe('textoParaLeer', () => {
  it('quita Markdown y la marca de imagen', () => {
    expect(textoParaLeer('**Hola**, soy *JARVIS*.\n\n[[imagen:/sorpresas/fernando-alonso.jpg]]')).toBe('Hola, soy JARVIS.')
    expect(textoParaLeer('# Título\n* uno\n* dos')).toBe('Título uno dos')
    expect(textoParaLeer('usa `calcular` y [[imagen:https://malo.example/x.png]] ya')).toBe('usa calcular y ya')
  })

  it('no lee las URL enteras', () => {
    expect(textoParaLeer('mira https://example.com/una/ruta/larga')).toBe('mira enlace')
  })
})

describe('trocearFrases', () => {
  it('agrupa frases sin pasar del máximo', () => {
    expect(trocearFrases('Hola. Qué tal? Bien.', 12)).toEqual(['Hola.', 'Qué tal?', 'Bien.'])
    expect(trocearFrases('Hola. Qué tal?', 100)).toEqual(['Hola. Qué tal?'])
  })

  it('parte por palabras una frase demasiado larga', () => {
    const trozos = trocearFrases('uno dos tres cuatro cinco seis siete', 10)
    expect(trozos.every((t) => t.length <= 10)).toBe(true)
    expect(trozos.join(' ')).toBe('uno dos tres cuatro cinco seis siete')
  })

  it('texto vacío no da frases', () => {
    expect(trocearFrases('')).toEqual([])
  })
})

describe('elegirVoz', () => {
  const v = (lang: string, name = lang) => ({ lang, name })
  it('prefiere es-ES, luego cualquier español', () => {
    expect(elegirVoz([v('en-US'), v('es-MX'), v('es-ES')])?.lang).toBe('es-ES')
    expect(elegirVoz([v('en-US'), v('es_MX')])?.lang).toBe('es_MX')
    expect(elegirVoz([v('en-US')])).toBeNull()
    expect(elegirVoz([])).toBeNull()
  })
})

describe('decidirLectura', () => {
  const base: EstadoLectura = { conversacionId: 'a', enviando: false, activa: true }
  const respuesta = { rol: 'asistente' as const }

  it('lee cuando termina la respuesta en la misma conversación', () => {
    expect(decidirLectura({ ...base, enviando: true }, { ...base, ultimo: respuesta }, 'a')).toBe('leer')
  })

  it('no lee si la voz está desactivada, si falló o si se cambió de conversación', () => {
    expect(decidirLectura({ ...base, enviando: true, activa: false }, { ...base, activa: false, ultimo: respuesta }, 'a')).toBeNull()
    expect(decidirLectura({ ...base, enviando: true }, { ...base, ultimo: { rol: 'usuario' } }, 'a')).toBeNull()
    expect(decidirLectura({ ...base, enviando: true }, { ...base, ultimo: respuesta }, 'b')).toBeNull()
    expect(decidirLectura({ ...base, enviando: true }, { ...base, ultimo: { rol: 'asistente', parcial: true } }, 'a')).toBeNull()
  })

  it('al abrir una conversación con respuestas no lee nada', () => {
    expect(decidirLectura(base, { ...base, ultimo: respuesta }, 'a')).toBeNull()
  })

  it('calla al enviar otro mensaje, al cambiar de conversación o al desactivarla', () => {
    expect(decidirLectura(base, { ...base, enviando: true }, 'a')).toBe('callar')
    expect(decidirLectura(base, { ...base, conversacionId: 'b' }, 'a')).toBe('callar')
    expect(decidirLectura(base, { ...base, activa: false }, 'a')).toBe('callar')
  })
})

function sintetizadorFalso(voces: { lang: string; name: string }[] = []) {
  const dichos: Enunciado[] = []
  let cancelaciones = 0
  const s: Sintetizador = {
    speak: (e) => { dichos.push(e) },
    cancel: () => { cancelaciones += 1 },
    getVoices: () => voces as SpeechSynthesisVoice[],
  }
  const crear = (text: string): Enunciado => ({ text, lang: '', rate: 1, pitch: 1, voice: null })
  return { s, crear, dichos, cancelaciones: () => cancelaciones }
}

describe('Locutor', () => {
  it('lee en español con los parámetros del personaje y corta lo anterior', () => {
    const f = sintetizadorFalso([{ lang: 'en-GB', name: 'x' }, { lang: 'es-ES', name: 'Lucía' }])
    const locutor = new Locutor(f.s, f.crear)
    expect(locutor.leer('**Buenas.** ¿En qué le ayudo?', 'reglas')).toBe(1)
    expect(f.cancelaciones()).toBe(1)
    expect(f.dichos[0]).toMatchObject({ text: 'Buenas. ¿En qué le ayudo?', lang: 'es-ES', ...PARAMETROS_VOZ.reglas })
    expect(f.dichos[0].voice?.name).toBe('Lucía')
  })

  it('sin voz española pide es-ES al sistema; Ultron habla más grave que Bender', () => {
    const f = sintetizadorFalso()
    new Locutor(f.s, f.crear).leer('Hola', 'llm')
    expect(f.dichos[0]).toMatchObject({ lang: 'es-ES', voice: null })
    expect(PARAMETROS_VOZ.llm.pitch).toBeLessThan(PARAMETROS_VOZ.eco.pitch)
    expect(PARAMETROS_VOZ.eco.rate).toBeGreaterThan(PARAMETROS_VOZ.reglas.rate)
  })

  it('sin síntesis de voz en el entorno no hay locutor', () => {
    expect(crearLocutorNavegador({} as typeof globalThis)).toBeNull()
  })
})
