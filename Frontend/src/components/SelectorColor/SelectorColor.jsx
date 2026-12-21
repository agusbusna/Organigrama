import { useEffect, useRef, useState } from 'react'
import { PALETA_COLORES, colorSeguro, nombreColor } from '../../utils/colores'
import './SelectorColor.css'

/* Boton circular con el color actual que abre una paleta compacta de colores.
   Se usa para elegir el color de una persona (Cuentas Claras) o de un responsable
   de lista de evento sin ocupar lugar cuando esta cerrado. */
export default function SelectorColor({
    color,
    onChange,
    disabled = false,
    titulo = 'Elegir color',
    className = ''
}) {
    const [abierto, setAbierto] = useState(false)
    const contenedorRef = useRef(null)
    const actual = colorSeguro(color)

    useEffect(() => {
        if (!abierto) return undefined

        function handleClickFuera(event) {
            if (contenedorRef.current && !contenedorRef.current.contains(event.target)) {
                setAbierto(false)
            }
        }

        function handleKeyDown(event) {
            if (event.key === 'Escape') setAbierto(false)
        }

        document.addEventListener('mousedown', handleClickFuera)
        document.addEventListener('keydown', handleKeyDown)

        return () => {
            document.removeEventListener('mousedown', handleClickFuera)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [abierto])

    return (
        <span className={`selector-color ${className}`.trim()} ref={contenedorRef}>
            <button
                type="button"
                className="selector-color-btn"
                disabled={disabled}
                onClick={() => setAbierto((valor) => !valor)}
                title={titulo}
                aria-label={titulo}
                aria-expanded={abierto}
                aria-haspopup="true"
            >
                <span className="selector-color-muestra" style={{ background: actual }}></span>
                <span className="selector-color-flecha" aria-hidden="true">▾</span>
            </button>

            {abierto && (
                <span className="selector-color-popover" role="dialog" aria-label={titulo}>
                    <span className="selector-color-titulo">{titulo}</span>
                    <span className="selector-color-paleta">
                        {PALETA_COLORES.map((opcion) => {
                            const seleccionado = opcion.valor === actual

                            return (
                                <button
                                    key={opcion.valor}
                                    type="button"
                                    className={`selector-color-opcion${seleccionado ? ' seleccionada' : ''}`}
                                    style={{ background: opcion.valor }}
                                    title={opcion.nombre}
                                    aria-label={opcion.nombre}
                                    aria-pressed={seleccionado}
                                    onClick={() => {
                                        onChange(opcion.valor)
                                        setAbierto(false)
                                    }}
                                >
                                    {seleccionado ? '✓' : ''}
                                </button>
                            )
                        })}
                    </span>
                    <span className="selector-color-actual">Color actual: {nombreColor(actual)}</span>
                </span>
            )}
        </span>
    )
}
