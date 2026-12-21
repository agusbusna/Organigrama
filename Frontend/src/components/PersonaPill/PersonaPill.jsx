import { estiloPill } from '../../utils/colores'
import './PersonaPill.css'

/* Pildora con el nombre de una persona o responsable, coloreada segun su color de paleta.
   - Si recibe onClick se renderiza como <button> (ej. chip clickeable de una lista de evento).
   - activa = true la pinta con el color pleno (ej. responsable que ya marco el item). */
export default function PersonaPill({
    nombre,
    color,
    indice = 0,
    children,
    onClick,
    disabled = false,
    activa = false,
    className = '',
    title,
    ...rest
}) {
    const clases = `persona-pill${activa ? ' activa' : ''}${className ? ` ${className}` : ''}`
    const estilo = estiloPill(color, indice)
    const contenido = children ?? nombre

    if (onClick) {
        return (
            <button
                type="button"
                className={clases}
                style={estilo}
                onClick={onClick}
                disabled={disabled}
                title={title}
                {...rest}
            >
                {contenido}
            </button>
        )
    }

    return (
        <span className={clases} style={estilo} title={title} {...rest}>
            {contenido}
        </span>
    )
}
