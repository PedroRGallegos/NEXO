import { useEffect, useRef, useState } from 'react'
import { useNivelVoz } from '../../hooks/useNivelVoz'
import { CREDITO_BENDER, imagenBender, type ImagenBender } from '../../recursos/bender'
import type { PropsAvatar } from './tipos'
import '../../estilos/temas/eco.css'

const DESCRIPCION = { espera: 'holgazaneando', pensando: 'pensando', hablando: 'hablando' } as const

/* ECO · Bender. El avatar principal es la imagen oficial de Futurama API (enlazada, cacheada y con crédito),
   recortada a la cabeza; para «hablar», los dientes inferiores son un recorte de la misma imagen que baja con
   la voz y deja ver el hueco de la boca. Mientras carga, o si la API no responde, se muestra un robot
   industrial de diseño original (la «unidad ECO»), que también mueve la mandíbula.
   Sin canvas ni bucle permanente: la boca solo se anima mientras habla. */
export default function AvatarBender({ estado, voz }: PropsAvatar) {
  const raiz = useRef<HTMLDivElement>(null)
  const [imagen, setImagen] = useState<ImagenBender | null>(null)
  const [imagenLista, setImagenLista] = useState(false)
  const [imagenRota, setImagenRota] = useState(false)
  useNivelVoz(raiz, voz, estado === 'hablando')

  useEffect(() => {
    let vigente = true
    void imagenBender().then((i) => vigente && setImagen(i))
    return () => { vigente = false }
  }, [])

  const usarImagen = imagen && !imagenRota

  return (
    <div ref={raiz} className={`avatar-eco avatar-eco--${estado}`} role="img" aria-label={`Unidad Bender ${DESCRIPCION[estado]}`}>
      {usarImagen && (
        <span className={`bender-oficial${imagenLista ? ' bender-oficial--lista' : ''}`}>
          <img src={imagen.url} alt="" referrerPolicy="no-referrer" onLoad={() => setImagenLista(true)} onError={() => setImagenRota(true)} />
          <i className="bender-oficial__hueco" />
          <i className="bender-oficial__mandibula" style={{ backgroundImage: `url(${imagen.url})` }} />
        </span>
      )}
      {!(usarImagen && imagenLista) && <RobotEco />}
      {usarImagen && imagenLista && <small className="eco-credito">{CREDITO_BENDER}</small>}
    </div>
  )
}

/** Robot industrial de diseño original: cabeza cuadrada de chapa, visera con dos LED, antena de disco,
    tornillos laterales y rejilla de altavoz cuya mitad inferior baja con la voz. */
function RobotEco() {
  return (
    <svg className="robot-eco" viewBox="0 0 200 210" aria-hidden="true">
      <defs>
        <linearGradient id="eco-chapa" x1="0" x2="1">
          <stop offset="0" stopColor="#5b666d" />
          <stop offset="0.4" stopColor="#bcc6cc" />
          <stop offset="1" stopColor="#4a545b" />
        </linearGradient>
      </defs>
      {/* Antena de disco */}
      <line x1="100" y1="44" x2="100" y2="22" stroke="#7d8890" strokeWidth="4" />
      <path className="robot-eco__disco" d="M84 22 Q100 6 116 22 Z" />
      {/* Tornillos laterales */}
      <rect x="24" y="92" width="16" height="34" rx="5" fill="#6b767d" stroke="#2b3237" strokeWidth="2" />
      <rect x="160" y="92" width="16" height="34" rx="5" fill="#6b767d" stroke="#2b3237" strokeWidth="2" />
      {/* Cabeza */}
      <rect x="38" y="44" width="124" height="134" rx="20" fill="url(#eco-chapa)" stroke="#2b3237" strokeWidth="2.5" />
      <path d="M38 70 H162" stroke="#2b3237" strokeOpacity="0.35" strokeWidth="2" />
      {[50, 150].map((x) => [56, 166].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#3a434a" />))}
      {/* Visera con LED */}
      <rect x="54" y="80" width="92" height="36" rx="8" fill="#121719" stroke="#80909a" strokeWidth="2.5" />
      <g className="robot-eco__ojos">
        <rect x="70" y="90" width="20" height="16" rx="3" />
        <rect x="110" y="90" width="20" height="16" rx="3" />
      </g>
      {/* Rejilla de altavoz: la mitad inferior es la mandíbula */}
      <rect x="66" y="132" width="68" height="34" rx="6" fill="#0d1012" />
      <rect x="64" y="128" width="72" height="16" rx="5" fill="#2a3237" stroke="#80909a" strokeWidth="2" />
      <path d="M72 136 H128" stroke="#7ee878" strokeOpacity="0.5" strokeWidth="2" strokeDasharray="4 3" />
      <g className="robot-eco__mandibula">
        <rect x="64" y="146" width="72" height="16" rx="5" fill="#2a3237" stroke="#80909a" strokeWidth="2" />
        <path d="M72 154 H128" stroke="#7ee878" strokeOpacity="0.5" strokeWidth="2" strokeDasharray="4 3" />
      </g>
    </svg>
  )
}
