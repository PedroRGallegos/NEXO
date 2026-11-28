import { useRef, useState } from 'react'
import { useNivelVoz } from '../../hooks/useNivelVoz'
import type { PropsAvatar } from './tipos'
import '../../estilos/temas/ultron.css'

const TAU = Math.PI * 2

/** Marcas de escala del anillo exterior (se calculan una vez, no en cada render). */
const MARCAS = Array.from({ length: 96 }, (_, i) => {
  const a = (i / 96) * TAU
  const r0 = 90, r1 = i % 8 === 0 ? 97 : 93.5
  return `M${(Math.cos(a) * r0).toFixed(2)} ${(Math.sin(a) * r0).toFixed(2)}L${(Math.cos(a) * r1).toFixed(2)} ${(Math.sin(a) * r1).toFixed(2)}`
}).join('')

const LINEAS_DATOS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * TAU + 0.1
  return `M${(Math.cos(a) * 66).toFixed(2)} ${(Math.sin(a) * 66).toFixed(2)}L${(Math.cos(a) * 81).toFixed(2)} ${(Math.sin(a) * 81).toFixed(2)}`
}).join('')

const HEXAGONO = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * TAU + Math.PI / 6
  return `${(Math.cos(a) * 46).toFixed(2)},${(Math.sin(a) * 46).toFixed(2)}`
}).join(' ')

/** Fotograma de Vengadores: la era de Ultrón aportado por el equipo, recortado a 480 px webp (~18 KB).
    Uso académico no comercial con crédito visible; si no carga, se dibuja el núcleo centinela de respaldo. */
const FOTO = '/ultron/ultron-ucm.webp'
export const CREDITO_ULTRON = 'Ultron (UCM) © Marvel Studios · uso académico'

const DESCRIPCION = { espera: 'en vigilancia', pensando: 'computando', hablando: 'transmitiendo' } as const

/* LLM · Ultron. El retrato es la foto del UCM dentro de anillos de datos SVG; para «hablar», la mandíbula es un
   recorte del propio fotograma que baja con la voz y deja ver un hueco con brillo rojo, y los ojos se encienden.
   Respaldo sin foto: núcleo centinela de diseño original (hexágono con lente central y rejilla que se abre).
   Solo SVG + CSS: en reposo nada se anima; con actividad, rotaciones y opacidades. */
export default function AvatarUltron({ estado, voz }: PropsAvatar) {
  const raiz = useRef<HTMLDivElement>(null)
  const [fotoRota, setFotoRota] = useState(false)
  useNivelVoz(raiz, voz, estado === 'hablando')

  return (
    <div ref={raiz} className={`ultron-avatar ultron--${estado}`} role="img" aria-label={`ULTRON ${DESCRIPCION[estado]}`}>
      <svg className="ultron" viewBox="-100 -100 200 200" aria-hidden="true">
        <defs>
          <radialGradient id="ultron-halo">
            <stop offset="0" stopColor="#ff2640" stopOpacity="0.45" />
            <stop offset="0.55" stopColor="#a3101f" stopOpacity="0.14" />
            <stop offset="1" stopColor="#a3101f" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ultron-lente">
            <stop offset="0" stopColor="#fff1c9" />
            <stop offset="0.35" stopColor="#ff4a2a" />
            <stop offset="1" stopColor="#5a0610" />
          </radialGradient>
          <linearGradient id="ultron-barrido" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ff2640" stopOpacity="0" />
            <stop offset="1" stopColor="#ff2640" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <circle className="ultron__halo" r="80" fill="url(#ultron-halo)" />
        <path className="ultron__marcas" d={MARCAS} />
        <circle className="ultron__anillo ultron__anillo--a" r="85" />
        <circle className="ultron__anillo ultron__anillo--b" r="76" />
        <g className="ultron__barrido">
          <circle r="88" fill="none" />
          <path d="M0 0 L88 0 A88 88 0 0 1 67.4 56.6 Z" fill="url(#ultron-barrido)" />
        </g>
        <path className="ultron__datos" d={LINEAS_DATOS} />
        {fotoRota && (
          <g className="centinela">
            <polygon className="centinela__casco" points={HEXAGONO} />
            <circle className="centinela__aro" r="22" />
            <circle className="centinela__lente" r="14" fill="url(#ultron-lente)" />
            <rect className="centinela__hueco" x="-16" y="27" width="32" height="10" />
            <rect className="centinela__rejilla" x="-18" y="24" width="36" height="5" />
            <rect className="centinela__mandibula" x="-18" y="30" width="36" height="5" />
          </g>
        )}
      </svg>
      {!fotoRota && (
        <>
          <span className="ultron-foto">
            <img src={FOTO} alt="" width={480} height={480} decoding="async" onError={() => setFotoRota(true)} />
            <i className="ultron-foto__hueco" />
            <i className="ultron-foto__mandibula" style={{ backgroundImage: `url(${FOTO})` }} />
            <i className="ultron-foto__ojo ultron-foto__ojo--izq" />
            <i className="ultron-foto__ojo ultron-foto__ojo--der" />
          </span>
          <small className="ultron-credito">{CREDITO_ULTRON}</small>
        </>
      )}
    </div>
  )
}
