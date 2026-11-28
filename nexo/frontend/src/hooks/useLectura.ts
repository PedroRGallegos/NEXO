import { useEffect, useRef, useState } from 'react'
import type { Mensaje } from '../api/tipos'
import { crearLocutorNavegador, decidirLectura, type EstadoLectura } from '../habla'
import { guardarVozActiva, leerVozActiva } from '../preferencias'
import { temaDeMensaje } from '../temas'

interface Opciones {
  conversacionId: string | null
  modeloConversacion: string | null
  enviando: boolean
  ultimo: Mensaje | undefined
}

/** Lectura en voz alta de la respuesta final del asistente (opcional; preferencia guardada en el navegador). */
export function useLectura({ conversacionId, modeloConversacion, enviando, ultimo }: Opciones) {
  const [locutor] = useState(crearLocutorNavegador)
  const [activa, setActiva] = useState(() => locutor !== null && leerVozActiva())
  const antes = useRef<EstadoLectura>({ conversacionId, enviando, activa, ultimo })
  const idEnvio = useRef<string | null>(null)

  useEffect(() => {
    const ahora: EstadoLectura = { conversacionId, enviando, activa, ultimo }
    if (enviando && !antes.current.enviando) idEnvio.current = conversacionId
    const accion = decidirLectura(antes.current, ahora, idEnvio.current)
    antes.current = ahora
    if (!locutor || !accion) return
    if (accion === 'callar') locutor.callar()
    else if (ultimo) locutor.leer(ultimo.contenido, temaDeMensaje(ultimo, modeloConversacion).id)
  }, [locutor, conversacionId, modeloConversacion, enviando, activa, ultimo])

  useEffect(() => () => locutor?.callar(), [locutor])

  const alternar = () => {
    const nueva = !activa
    setActiva(nueva)
    guardarVozActiva(nueva)
  }

  return { soportada: locutor !== null, activa, alternar }
}
