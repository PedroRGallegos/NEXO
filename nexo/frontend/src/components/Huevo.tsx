import { useEffect, useState } from 'react'
import type { Huevo as TipoHuevo } from '../huevos'

const DURACION_MS = 5600

/* Imágenes reales aportadas por el equipo (no se dibuja ni se genera a personas reales).
   La celebración del GP de Australia 2006 es una tira de 4 cuadros (fotogramas 1, 2, 3 y 2 del vídeo,
   recortados, alineados y limpiados) que CSS recorre en bucle. Si no carga, se usa la foto de respaldo. */
const TIRA_CELEBRACION = '/sorpresas/alonso-australia-2006.webp'
const FOTO_RESPALDO = '/sorpresas/fernando-alonso.jpg'
const CONFETI = Array.from({ length: 18 }, (_, i) => i)

interface Props {
  tipo: TipoHuevo
  onTerminar: () => void
}

export function Huevo({ tipo, onTerminar }: Props) {
  const [animada, setAnimada] = useState(true)

  useEffect(() => {
    const t = window.setTimeout(onTerminar, DURACION_MS)
    return () => window.clearTimeout(t)
  }, [tipo, onTerminar])

  return (
    <div className="huevo" role="dialog" aria-label="Sorpresa: Fernando Alonso" onClick={onTerminar}>
      <div className="huevo__caja">
        <div className="huevo__confeti" aria-hidden="true">
          {CONFETI.map((i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 6) * -0.35}s` }} className={`huevo__papel huevo__papel--${i % 3}`} />
          ))}
        </div>
        <figure className={`huevo__foto${animada ? ' huevo__foto--animada' : ''}`}>
          {animada ? (
            <img
              className="huevo__tira"
              src={TIRA_CELEBRACION}
              alt="Fernando Alonso celebrando su victoria en el GP de Australia 2006"
              onError={() => setAnimada(false)}
            />
          ) : (
            <img src={FOTO_RESPALDO} alt="Fernando Alonso" />
          )}
        </figure>
        <p className="huevo__texto">Siempre se puede ganar</p>
        <p className="huevo__sub">Fernando Alonso{animada ? ' · Australia 2006' : ''}</p>
        <button className="boton boton--icono huevo__cerrar" onClick={(e) => { e.stopPropagation(); onTerminar() }} aria-label="Cerrar sorpresa">✕</button>
      </div>
    </div>
  )
}
