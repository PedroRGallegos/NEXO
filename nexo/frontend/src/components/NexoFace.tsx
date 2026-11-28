import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type PointerEvent } from 'react'
import { MedidorRespuesta, type Telemetria } from '../telemetria'
import type { IdTema, Tema } from '../temas'
import { GeneradorVoz } from '../voz'
import type { PropsAvatar } from './avatares/tipos'

/* Cada avatar (y su hoja de estilos) es un trozo aparte: solo se descarga al elegir ese modelo. */
const AVATARES: Record<IdTema, ComponentType<PropsAvatar>> = {
  general: lazy(() => import('./avatares/AvatarNexo')),
  eco: lazy(() => import('./avatares/AvatarBender')),
  reglas: lazy(() => import('./avatares/AvatarJarvis')),
  llm: lazy(() => import('./avatares/AvatarUltron')),
}

const formatoMs = (ms: number | null) => (ms === null ? '—' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`)

interface Props {
  conversacionId: string | null
  hablando: boolean
  procesando: boolean
  comando: string
  respuesta: string
  modelo: string | null
  tokens: number
  limite: number
  conectado: boolean | null
  tema: Tema
}

const DURACION_VISUALIZACION_MS = 1400
export function NexoFace({ conversacionId, hablando, procesando, comando, respuesta, modelo, tokens, limite, conectado, tema }: Props) {
  const [colaHablando, setColaHablando] = useState(false)
  const [voz] = useState(() => new GeneradorVoz())
  const marco = useRef<HTMLDivElement>(null)
  const nucleo = useRef<HTMLDivElement>(null)
  const inclinacion = useRef({ x: 0, y: 0 })
  const frameMovimiento = useRef<number | null>(null)
  const conversacionAnterior = useRef(conversacionId)
  const respuestaAnterior = useRef(respuesta)
  const activa = hablando || colaHablando
  const pensando = procesando && !activa
  const enviando = hablando || procesando
  const [medidor] = useState(() => new MedidorRespuesta())
  const [telemetria, setTelemetria] = useState<Telemetria | null>(null)

  // Telemetría real del cliente: desde que se envía hasta el primer fragmento y hasta el final.
  useEffect(() => {
    if (enviando) medidor.iniciar(performance.now())
    else if (medidor.activo) setTelemetria(medidor.terminar(performance.now(), respuesta.length))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo interesa el cambio de `enviando`
  }, [enviando, medidor])
  useEffect(() => {
    if (enviando && respuesta) medidor.fragmento(performance.now())
  }, [enviando, respuesta, medidor])

  useEffect(() => {
    if (conversacionAnterior.current !== conversacionId) {
      conversacionAnterior.current = conversacionId
      respuestaAnterior.current = respuesta
      voz.reiniciar()
      setColaHablando(false)
      return
    }

    if (!respuesta) {
      respuestaAnterior.current = ''
      voz.reiniciar()
      setColaHablando(false)
      return
    }

    const previa = respuestaAnterior.current
    if (respuesta === previa) return
    respuestaAnterior.current = respuesta
    // Solo se «dice» lo que llega nuevo; si el servidor reenvía el mismo texto (p. ej. sin espacios finales) no se repite.
    const nuevo = respuesta.startsWith(previa) ? respuesta.slice(previa.length) : respuesta.trim() === previa.trim() ? '' : respuesta
    voz.empujar(nuevo)
    setColaHablando(true)
    // La esfera sigue «hablando» el tiempo que tarda en decir lo que hay en cola.
    const ms = Math.max(DURACION_VISUALIZACION_MS, voz.segundosPendientes() * 1000 + 300)
    const temporizador = window.setTimeout(() => setColaHablando(false), ms)
    return () => window.clearTimeout(temporizador)
  }, [conversacionId, respuesta, voz])

  useEffect(() => () => {
    if (frameMovimiento.current !== null) window.cancelAnimationFrame(frameMovimiento.current)
  }, [])

  const actualizarInclinacion = () => {
    if (frameMovimiento.current !== null) return
    frameMovimiento.current = window.requestAnimationFrame(() => {
      nucleo.current?.style.setProperty('--nexo-inclinacion-x', `${inclinacion.current.x}deg`)
      nucleo.current?.style.setProperty('--nexo-inclinacion-y', `${inclinacion.current.y}deg`)
      frameMovimiento.current = null
    })
  }

  const seguirCursor = (evento: PointerEvent<HTMLElement>) => {
    const limites = marco.current?.getBoundingClientRect()
    if (!limites) return
    const x = Math.max(-0.5, Math.min(0.5, (evento.clientX - limites.left) / limites.width - 0.5))
    const y = Math.max(-0.5, Math.min(0.5, (evento.clientY - limites.top) / limites.height - 0.5))
    inclinacion.current = { x: -y * 7, y: x * 9 }
    actualizarInclinacion()
  }

  const centrar = () => {
    inclinacion.current = { x: 0, y: 0 }
    actualizarInclinacion()
  }
  const estadoNucleo = activa ? 'hablando' : pensando ? 'pensando' : 'espera'
  const textoEstado = tema.estados[estadoNucleo]
  const Avatar = AVATARES[tema.id]

  const porcentaje = Math.min(100, Math.round((tokens / Math.max(1, limite)) * 100))
  const enlace = conectado === null ? 'COMPROBANDO' : conectado ? 'API EN LÍNEA' : 'SIN CONEXIÓN'

  return (
    <section
      className={`nexo-visual${activa ? ' nexo-visual--hablando' : ''}${pensando ? ' nexo-visual--pensando' : ''}`}
      aria-label={`Núcleo visual de ${tema.personaje}, ${textoEstado.toLowerCase()}`}
      onPointerMove={seguirCursor}
      onPointerLeave={centrar}
    >
      <div className="nexo-visual__marco" aria-hidden="true"><i /><i /><i /><i /></div>

      <div className="nexo-visual__cabecera">
        <span className="nexo-visual__identidad"><i /> {tema.personaje} <b>/</b> {tema.rol}</span>
        <span className="nexo-visual__canal"><i /> {enlace}</span>
      </div>

      <div className="nexo-visual__hud nexo-visual__hud--izquierdo" aria-label="Datos de la conversación">
        <span className="nexo-visual__etiqueta">MODELO</span>
        <strong className="nexo-visual__valor">{modelo ?? '—'}</strong>
        <span className="nexo-visual__etiqueta">CONTEXTO (ESTIMADO)</span>
        <span className="nexo-visual__dato">{tokens}<small> / {limite} tokens</small></span>
        <span className="nexo-visual__barra"><i style={{ width: `${porcentaje}%` }} /></span>
      </div>

      <div className="nexo-visual__centro" ref={marco}>
        <div className="nexo-visual__nucleo" ref={nucleo}>
          <Suspense fallback={<span className="avatar-cargando" aria-hidden="true" />}>
            <Avatar estado={estadoNucleo} voz={voz} />
          </Suspense>
        </div>
      </div>

      <div className="nexo-visual__hud nexo-visual__hud--derecho">
        <span className="nexo-visual__etiqueta">ESTADO</span>
        <strong className="nexo-visual__estado" role="status" aria-live="polite">
          {textoEstado}
        </strong>
        <span className="nexo-visual__etiqueta nexo-visual__etiqueta--comando">ÚLTIMO COMANDO</span>
        <span className="nexo-visual__comando" title={comando || 'Sin comandos'}>
          {comando || 'SIN COMANDOS'}
        </span>
        {tema.id === 'llm' && (
          <dl className="telemetria" aria-label="Telemetría de la última respuesta, medida en el navegador">
            <dt>1.er fragmento</dt><dd>{formatoMs(telemetria?.primerFragmentoMs ?? null)}</dd>
            <dt>Duración</dt><dd>{telemetria ? formatoMs(telemetria.totalMs) : '—'}</dd>
            <dt>Caracteres/s</dt><dd>{telemetria?.caracteresPorSegundo ?? '—'}</dd>
          </dl>
        )}
      </div>
    </section>
  )
}
