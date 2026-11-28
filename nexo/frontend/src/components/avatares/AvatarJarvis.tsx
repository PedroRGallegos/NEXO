import { EsferaJarvis, PALETA_JARVIS } from '../EsferaJarvis'
import type { PropsAvatar } from './tipos'
import '../../estilos/temas/jarvis.css'

/** REGLAS · JARVIS: la esfera holográfica de siempre con la paleta dorada/ámbar y un halo de pulso suave. */
export default function AvatarJarvis({ estado, voz }: PropsAvatar) {
  return (
    <div className={`avatar-jarvis avatar-jarvis--${estado}`}>
      <span className="avatar-jarvis__halo" aria-hidden="true" />
      <EsferaJarvis estado={estado} voz={voz} paleta={PALETA_JARVIS} nombre="JARVIS" />
    </div>
  )
}
