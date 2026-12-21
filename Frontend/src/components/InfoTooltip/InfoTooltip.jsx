import { useEffect, useId, useRef, useState } from 'react'
import './InfoTooltip.css'

/* Iconito de info con pop-up desplegable al pasar el mouse o enfocarlo.
   Reemplaza a los subtitulos fijos de las cabeceras para no ocupar espacio ni hacer ruido visual.
   El pop-up se corre horizontalmente si no entra en la pantalla. */
export default function InfoTooltip({ children, etiqueta = 'Más información' }) {
    const [abierto, setAbierto] = useState(false)
    const [desplazamiento, setDesplazamiento] = useState(0)
    const contenedorRef = useRef(null)
    const popoverRef = useRef(null)
    const popoverId = useId()

    useEffect(() => {
        if (!abierto) return undefined

        function cerrarConClickFuera(event) {
            if (contenedorRef.current && !contenedorRef.current.contains(event.target)) {
                setAbierto(false)
            }
        }

        function cerrarConEscape(event) {
            if (event.key === 'Escape') {
                setAbierto(false)
            }
        }

        document.addEventListener('pointerdown', cerrarConClickFuera)
        document.addEventListener('keydown', cerrarConEscape)

        return () => {
            document.removeEventListener('pointerdown', cerrarConClickFuera)
            document.removeEventListener('keydown', cerrarConEscape)
        }
    }, [abierto])

    if (children === undefined || children === null || children === '') {
        return null
    }

    function ajustarPosicion() {
        const popover = popoverRef.current

        if (!popover) return

        const margen = 12
        const rect = popover.getBoundingClientRect()
        /* El rect incluye el desplazamiento actual: lo descontamos para partir de left: 0 */
        const izquierdaBase = rect.left - desplazamiento
        const derechaBase = rect.right - desplazamiento
        const derechaMaxima = window.innerWidth - margen
        let delta = 0

        if (derechaBase > derechaMaxima) {
            delta = derechaMaxima - derechaBase
        }

        if (izquierdaBase + delta < margen) {
            delta = margen - izquierdaBase
        }

        setDesplazamiento(delta)
    }

    function abrir() {
        ajustarPosicion()
        setAbierto(true)
    }

    return (
        <span
            ref={contenedorRef}
            className="info-tooltip"
            onMouseEnter={abrir}
            onMouseLeave={() => setAbierto(false)}
        >
            <button
                type="button"
                className="info-trigger"
                aria-label={etiqueta}
                aria-expanded={abierto}
                aria-describedby={abierto ? popoverId : undefined}
                onFocus={abrir}
                onBlur={() => setAbierto(false)}
                onClick={abrir}
            >
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">
                    <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2" />
                    <line x1="12" y1="11" x2="12" y2="16.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <circle cx="12" cy="7.5" r="1.2" fill="currentColor" />
                </svg>
            </button>

            <span
                ref={popoverRef}
                id={popoverId}
                role="tooltip"
                className={`info-popover${abierto ? ' open' : ''}`}
                style={{ '--info-shift': `${desplazamiento}px` }}
            >
                {children}
            </span>
        </span>
    )
}
