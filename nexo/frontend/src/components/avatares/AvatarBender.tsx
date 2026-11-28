import { useEffect, useRef, useState } from 'react'
import { useNivelVoz } from '../../hooks/useNivelVoz'
import { CREDITO_BENDER, imagenBender, type ImagenBender } from '../../recursos/bender'
import type { PropsAvatar } from './tipos'
import '../../estilos/temas/eco.css'

const DESCRIPCION = { espera: 'holgazaneando', pensando: 'pensando', hablando: 'hablando' } as const

/* Robot industrial dibujado en SVG para este proyecto, inspirado en Bender (Futurama): cabeza de lata,
   antena, visera con dos ojos y rejilla de boca. Las expresiones son CSS (párpados, pupilas, mandíbula):
   sin canvas ni bucle permanente; la mandíbula solo se mueve mientras habla. */
export default function AvatarBender({ estado, voz }: PropsAvatar) {
  const raiz = useRef<SVGSVGElement>(null)
  const [imagen, setImagen] = useState<ImagenBender | null>(null)
  const [imagenRota, setImagenRota] = useState(false)
  useNivelVoz(raiz, voz, estado === 'hablando')

  useEffect(() => {
    let vigente = true
    void imagenBender().then((i) => vigente && setImagen(i))
    return () => { vigente = false }
  }, [])

  return (
    <div className="avatar-bender">
      <svg ref={raiz} className={`bender bender--${estado}`} viewBox="0 0 200 230" role="img" aria-label={`Unidad Bender ${DESCRIPCION[estado]}`}>
        <defs>
          <linearGradient id="bender-metal" x1="0" x2="1">
            <stop offset="0" stopColor="#59646b" />
            <stop offset="0.35" stopColor="#c9d1d6" />
            <stop offset="0.6" stopColor="#9aa5ac" />
            <stop offset="1" stopColor="#47515a" />
          </linearGradient>
          <clipPath id="bender-ojos">
            <circle cx="78" cy="103" r="17" />
            <circle cx="122" cy="103" r="17" />
          </clipPath>
        </defs>
        <g className="bender__cabeza">
          <line x1="100" y1="14" x2="100" y2="38" stroke="url(#bender-metal)" strokeWidth="5" />
          <circle className="bender__bola" cx="100" cy="11" r="7" />
          <path d="M84 40 Q100 30 116 40 Z" fill="#7d8890" />
          <path d="M50 96 Q50 38 100 38 Q150 38 150 96 L150 196 Q100 206 50 196 Z" fill="url(#bender-metal)" stroke="#2b3237" strokeWidth="2" />
          {/* Remaches */}
          {[62, 138].map((x) => <circle key={x} cx={x} cy={186} r="2.2" fill="#3a434a" />)}
          {/* Visera */}
          <rect x="38" y="80" width="124" height="46" rx="23" fill="#14191c" stroke="#7f8b93" strokeWidth="3" />
          <circle cx="78" cy="103" r="17" fill="#f3efd8" />
          <circle cx="122" cy="103" r="17" fill="#f3efd8" />
          <g className="bender__pupilas">
            <rect x="73" y="98" width="10" height="10" fill="#111" />
            <rect x="117" y="98" width="10" height="10" fill="#111" />
          </g>
          <g clipPath="url(#bender-ojos)">
            <rect className="bender__parpado" x="58" y="85" width="84" height="36" fill="#8e9aa1" />
          </g>
          {/* Boca: rejilla que se abre con la voz */}
          <g className="bender__boca">
            <rect x="64" y="150" width="72" height="34" rx="10" fill="#1b120c" />
            <path d="M62 162 V157 Q62 146 75 146 H125 Q138 146 138 157 V162 Z" fill="#ece5c6" stroke="#2b3237" strokeWidth="2" />
            <path d="M81 146 V162 M100 146 V162 M119 146 V162" stroke="#2b3237" strokeWidth="2" />
            <g className="bender__mandibula">
              <path d="M62 162 H138 V167 Q138 178 125 178 H75 Q62 178 62 167 Z" fill="#ece5c6" stroke="#2b3237" strokeWidth="2" />
              <path d="M81 162 V178 M100 162 V178 M119 162 V178" stroke="#2b3237" strokeWidth="2" />
            </g>
          </g>
        </g>
      </svg>
      {imagen && !imagenRota && (
        <figure className="bender-ficha">
          <img src={imagen.url} alt={imagen.nombre} width={56} height={56} loading="lazy" referrerPolicy="no-referrer" onError={() => setImagenRota(true)} />
          <figcaption>{CREDITO_BENDER}</figcaption>
        </figure>
      )}
    </div>
  )
}
