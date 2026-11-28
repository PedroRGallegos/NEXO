import type { api } from './cliente'
import type { Conversacion } from './tipos'

type Cliente = Pick<typeof api, 'crear' | 'cambiarModelo'>

/** Crea una conversación y, si se pide un modelo distinto del que asigna el servidor por defecto, lo aplica.
    Así `/limpiar` y «Nueva conversación» conservan el modelo (y la identidad visual) que estaba elegido.
    Si el cambio falla (p. ej. el modelo dejó de estar disponible), se devuelve la conversación creada con el
    modelo por defecto junto con el error, para mostrarlo sin perder la conversación nueva. */
export async function crearConModelo(
  cliente: Cliente,
  modelo?: string | null,
): Promise<{ conversacion: Conversacion; error?: unknown }> {
  const conversacion = await cliente.crear()
  if (!modelo || conversacion.modelo === modelo) return { conversacion }
  try {
    return { conversacion: await cliente.cambiarModelo(conversacion.id, modelo) }
  } catch (error) {
    return { conversacion, error }
  }
}
