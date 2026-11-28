import type { Modelo } from '../api/tipos'
import { estaDisponible } from '../modelos'
import { temaDeModelo } from '../temas'

interface Props {
  modelos: Modelo[]
  actual: string | null
  bloqueado: boolean
  onModelo: (modelo: string) => void
}

/** Selector visible de modelo en la cabecera. Cambia el modelo REAL de la conversación (PATCH al servidor);
    el tema visual se deriva después de la respuesta del servidor, nunca antes. */
export function SelectorModelo({ modelos, actual, bloqueado, onModelo }: Props) {
  if (!modelos.length) return <span className="chip">modelo · {actual ?? '—'}</span>

  return (
    <div className="selector-modelo" role="radiogroup" aria-label="Modelo de la conversación">
      {modelos.map((m) => {
        const disponible = estaDisponible(m)
        const activo = m.id === actual
        const tema = temaDeModelo(m.id)
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={activo}
            disabled={!disponible || (bloqueado && !activo)}
            data-tema-opcion={tema.id}
            className={`selector-modelo__opcion${activo ? ' selector-modelo__opcion--activa' : ''}`}
            title={disponible ? `${m.nombre} · identidad ${tema.etiqueta}` : `${m.nombre}: ${m.motivo ?? 'no disponible'}`}
            onClick={() => !activo && onModelo(m.id)}
          >
            <i aria-hidden="true" />
            <span className="selector-modelo__id">{m.id}</span>
            <span className="selector-modelo__tema">{tema.etiqueta}</span>
          </button>
        )
      })}
    </div>
  )
}
