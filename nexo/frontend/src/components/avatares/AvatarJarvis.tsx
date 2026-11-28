import { EsferaJarvis, PALETA_JARVIS } from '../EsferaJarvis'
import type { PropsAvatar } from './tipos'
import '../../estilos/temas/jarvis.css'

/** REGLAS · JARVIS: holograma dorado/ámbar. La esfera lleva HUD exterior, destello y resplandor (ver PALETA_JARVIS);
    debajo, un proyector de luz da la sensación de holograma proyectado. El halo solo late con actividad. */
export default function AvatarJarvis({ estado, voz }: PropsAvatar) {
  return (
    <div className={`avatar-jarvis avatar-jarvis--${estado}`}>
      <span className="avatar-jarvis__proyector" aria-hidden="true" />
      <span className="avatar-jarvis__halo" aria-hidden="true" />
      <EsferaJarvis estado={estado} voz={voz} paleta={PALETA_JARVIS} nombre="JARVIS" />
    </div>
  )
}
