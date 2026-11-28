import { EsferaJarvis } from '../EsferaJarvis'
import type { PropsAvatar } from './tipos'

/** GENERAL · NEXO: esfera con la paleta cyberpunk; se ve mientras aún no se conoce el modelo de la conversación. */
export default function AvatarNexo({ estado, voz }: PropsAvatar) {
  return <EsferaJarvis estado={estado} voz={voz} />
}
