import { useEffect, useState } from 'react'
import type { Huevo as TipoHuevo } from '../huevos'

const DURACION_MS = 5200

/* Fotografías reales aportadas por el equipo (no se dibuja ni se genera a personas reales).
   La celebración de Australia 2006 se usa si existe; si no, la foto de Alonso que ya estaba en el proyecto. */
const FOTO_CELEBRACION = '/sorpresas/alonso-australia-2006.jpg'
const FOTO_RESPALDO = '/sorpresas/fernando-alonso.jpg'
const CONFETI = Array.from({ length: 18 }, (_, i) => i)

interface Props {
  tipo: TipoHuevo
  onTerminar: () => void
}

export function Huevo({ tipo, onTerminar }: Props) {
  const [foto, setFoto] = useState(FOTO_CELEBRACION)
  const esCelebracion = foto === FOTO_CELEBRACION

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
        <figure className="huevo__foto">
          <img
            src={foto}
            alt={esCelebracion ? 'Fernando Alonso celebrando su victoria en el GP de Australia 2006' : 'Fernando Alonso'}
            onError={() => setFoto((f) => (f === FOTO_RESPALDO ? f : FOTO_RESPALDO))}
          />
        </figure>
        <p className="huevo__texto">Siempre se puede ganar</p>
        <p className="huevo__sub">Fernando Alonso{esCelebracion ? ' · Australia 2006' : ''}</p>
        <button className="boton boton--icono huevo__cerrar" onClick={onTerminar} aria-label="Cerrar sorpresa">✕</button>
      </div>
    </div>
  )
}
