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

/** Dibuja la mitad izquierda y su reflejo: el busto es simétrico. */
function Par({ d, className, fill, stroke }: { d: string; className?: string; fill?: string; stroke?: string }) {
  return (
    <>
      <path className={className} d={d} fill={fill} stroke={stroke} />
      <path className={className} d={d} fill={fill} stroke={stroke} transform="scale(-1 1)" />
    </>
  )
}

/** Imagen aportada por el equipo (fotograma de Vengadores: la era de Ultrón), recortada y optimizada a 480 px webp (~18 KB).
    Uso académico no comercial con crédito visible; si no carga, se dibuja el busto SVG. */
const FOTO = '/ultron/ultron-ucm.webp'
export const CREDITO_ULTRON = 'Ultron (UCM) © Marvel Studios · uso académico'

const DESCRIPCION = { espera: 'en vigilancia', pensando: 'computando', hablando: 'transmitiendo' } as const

/* LLM · Ultron, con el diseño de Vengadores: la era de Ultrón (UCM), redibujado en SVG para este proyecto
   a partir de imágenes de referencia (no se incluye ningún fotograma): cráneo alargado de cromo con cresta,
   cejas angulosas, ojos rojos incandescentes, placas de mejilla, boca articulada, aletas curvas en las sienes,
   discos laterales, cuello de cables y hombreras con brillo rojo interior. Detrás, anillos de datos como marco.
   Solo SVG + CSS: en reposo nada se anima; con actividad, rotaciones y opacidades, y la mandíbula sigue la voz. */
export default function AvatarUltron({ estado, voz }: PropsAvatar) {
  const raiz = useRef<HTMLDivElement>(null)
  const [fotoRota, setFotoRota] = useState(false)
  useNivelVoz(raiz, voz, estado === 'hablando')

  return (
    <div ref={raiz} className={`ultron-avatar ultron--${estado}${fotoRota ? '' : ' ultron-avatar--foto'}`} role="img" aria-label={`ULTRON ${DESCRIPCION[estado]}`}>
    <svg className="ultron" viewBox="-100 -100 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="ultron-halo">
          <stop offset="0" stopColor="#ff2640" stopOpacity="0.45" />
          <stop offset="0.55" stopColor="#a3101f" stopOpacity="0.14" />
          <stop offset="1" stopColor="#a3101f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ultron-cromo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef1f4" />
          <stop offset="0.22" stopColor="#8e959e" />
          <stop offset="0.5" stopColor="#2b2f35" />
          <stop offset="0.72" stopColor="#5d646d" />
          <stop offset="1" stopColor="#141619" />
        </linearGradient>
        <linearGradient id="ultron-cromo-v" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9ced5" />
          <stop offset="0.4" stopColor="#4a5058" />
          <stop offset="1" stopColor="#101114" />
        </linearGradient>
        <linearGradient id="ultron-armadura" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a6069" />
          <stop offset="0.35" stopColor="#25282d" />
          <stop offset="1" stopColor="#0a0b0d" />
        </linearGradient>
        <radialGradient id="ultron-ojo">
          <stop offset="0" stopColor="#fff1c9" />
          <stop offset="0.3" stopColor="#ff6a2a" />
          <stop offset="0.65" stopColor="#ff1a2e" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ff1a2e" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ultron-brasa" cx="0.5" cy="0.4">
          <stop offset="0" stopColor="#ff2a1a" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ff2a1a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ultron-barrido" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff2640" stopOpacity="0" />
          <stop offset="1" stopColor="#ff2640" stopOpacity="0.3" />
        </linearGradient>
      </defs>

      {/* Marco: halo, escala y anillos de datos */}
      <circle className="ultron__halo" r="80" fill="url(#ultron-halo)" />
      <path className="ultron__marcas" d={MARCAS} />
      <circle className="ultron__anillo ultron__anillo--a" r="85" />
      <circle className="ultron__anillo ultron__anillo--b" r="76" />
      <g className="ultron__barrido">
        <circle r="88" fill="none" />
        <path d="M0 0 L88 0 A88 88 0 0 1 67.4 56.6 Z" fill="url(#ultron-barrido)" />
      </g>
      <path className="ultron__datos" d={LINEAS_DATOS} />

      {fotoRota && <g className="ultron__busto">
        {/* Hombreras y pecho */}
        <Par d="M-14 44 C-38 40 -62 48 -74 66 C-82 78 -84 90 -83 100 L-44 100 C-46 86 -42 70 -26 58 Z" fill="url(#ultron-armadura)" stroke="#7c838c" />
        <Par className="ultron__lineas" d="M-22 52 C-40 50 -58 58 -66 72 M-30 60 C-46 60 -60 68 -66 82 M-36 70 C-48 72 -58 80 -62 92" />
        <Par d="M-20 46 C-42 43 -60 51 -70 66 L-56 70 C-48 58 -34 51 -22 53 Z" fill="url(#ultron-cromo-v)" stroke="#16181b" />
        <Par d="M-19 49 L-8 45 L-6 58 L-24 63 Z" fill="url(#ultron-cromo)" stroke="#16181b" />
        <ellipse className="ultron__brasa" cx="0" cy="78" rx="30" ry="24" fill="url(#ultron-brasa)" />
        <path d="M-26 56 L26 56 L18 100 L-18 100 Z" fill="url(#ultron-armadura)" stroke="#6c737c" />
        <path className="ultron__lineas" d="M-20 64 L0 72 L20 64 M-18 74 L0 82 L18 74 M-16 84 L0 92 L16 84 M0 56 V100" />
        <Par className="ultron__grietas" d="M-12 66 L-6 70 M-14 78 L-8 80 M-10 90 L-5 92" />

        {/* Cuello de cables */}
        <path d="M-14 30 L14 30 L19 56 L-19 56 Z" fill="#16181b" />
        <path className="ultron__cables" d="M-11 32 C-12 42 -15 48 -17 56 M-6.5 34 C-7 44 -8 50 -10 56 M-2 35 V56 M2 35 V56 M6.5 34 C7 44 8 50 10 56 M11 32 C12 42 15 48 17 56" />

        <g className="ultron__cabeza">
          {/* Aletas curvas de las sienes */}
          <Par d="M-27 -54 C-40 -48 -45 -26 -41 -6 C-39 3 -36 10 -30 16 C-34 5 -36 -10 -34 -27 C-33 -38 -31 -47 -27 -54 Z" fill="url(#ultron-cromo)" stroke="#2a2d32" />
          {/* Cráneo */}
          <path d="M0 -82 C19 -82 30 -66 31 -43 C32 -27 30 -12 25 -1 C21 10 16 21 11 29 L6 36 L-6 36 L-11 29 C-16 21 -21 10 -25 -1 C-30 -12 -32 -27 -31 -43 C-30 -66 -19 -82 0 -82 Z" fill="url(#ultron-cromo)" stroke="#1c1e22" strokeWidth="1.2" />
          {/* Cresta y placas de la frente */}
          <Par d="M-2.5 -79 L-14 -69 L-16 -46 L-4 -37 Z" fill="url(#ultron-cromo-v)" stroke="#202328" />
          <path d="M0 -82 V-34" stroke="#0e0f11" strokeWidth="2" />
          <Par className="ultron__grietas" d="M-8 -64 L-11 -55 M-7 -50 L-10 -45" />
          {/* Discos laterales */}
          <Par d="M-27 -9 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0" fill="#2a2e33" stroke="#9aa1aa" />
          <Par d="M-27 -9 m-2 0 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0" fill="#0d0e10" stroke="#5b6169" />
          {/* Cuencas, cejas y ojos */}
          <Par d="M-26 -23 L-6 -14 L-8 -5 L-24 -10 Z" fill="#090a0c" />
          <Par className="ultron__brillo-ojo" d="M-16 -13 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0" fill="url(#ultron-ojo)" />
          <g className="ultron__ojos">
            <Par d="M-22 -17 L-9 -12 L-10 -8 L-21 -12 Z" fill="#ff3a2a" />
          </g>
          <Par className="ultron__ceja" d="M-29 -29 L-4 -17 L-5 -22 L-25 -34 Z" fill="url(#ultron-cromo-v)" stroke="#16181b" />
          {/* Nariz y placas de las mejillas */}
          <path d="M0 -20 L-4.5 -2 L0 3 L4.5 -2 Z" fill="url(#ultron-cromo-v)" stroke="#16181b" strokeWidth="0.8" />
          <Par d="M-25 -2 L-12 -5 L-9 11 L-17 19 Z" fill="url(#ultron-cromo)" stroke="#16181b" />
          {/* Boca articulada: labio superior fijo y mandíbula que se abre con la voz */}
          <rect className="ultron__garganta" x="-9" y="14" width="18" height="8" fill="#ff2a1a" />
          <path d="M-12 9 L12 9 L9 16 L-9 16 Z" fill="url(#ultron-cromo-v)" stroke="#16181b" strokeWidth="0.8" />
          <g className="ultron__mandibula">
            <path d="M-9.5 17 L9.5 17 L7 30 L-7 30 Z" fill="url(#ultron-cromo-v)" stroke="#16181b" strokeWidth="0.8" />
            <path d="M-4 18 V29 M0 18 V30 M4 18 V29" stroke="#16181b" strokeWidth="0.8" />
          </g>
        </g>
      </g>}
    </svg>
    {!fotoRota && (
      <>
        <span className="ultron-foto">
          <img src={FOTO} alt="" width={480} height={480} decoding="async" onError={() => setFotoRota(true)} />
          {/* Boca: la mandíbula es un recorte del propio fotograma que baja con la voz y deja ver el hueco */}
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
