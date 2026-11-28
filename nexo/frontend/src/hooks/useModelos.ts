import { useEffect, useState } from 'react'
import { api } from '../api/cliente'
import type { Modelo } from '../api/tipos'

/** Lista de modelos del servidor, pedida una sola vez (y otra si falló y vuelve la conexión).
    La comparten el selector de la cabecera y el panel de configuración. */
export function useModelos(conectado: boolean | null) {
  const [modelos, setModelos] = useState<Modelo[]>([])
  const [fallo, setFallo] = useState(false)
  const cargados = modelos.length > 0

  useEffect(() => {
    if (cargados || conectado === false) return
    let vigente = true
    api.modelos().then(
      (m) => { if (vigente) { setModelos(m); setFallo(false) } },
      () => { if (vigente) setFallo(true) },
    )
    return () => { vigente = false }
  }, [cargados, conectado])

  return { modelos, fallo }
}
