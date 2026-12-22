import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import Encabezado from '../../components/Encabezado/Encabezado'
import AgregarItemForm from './components/AgregarItemForm'
import EditarListaForm from './components/EditarListaForm'
import EncabezadoLista from './components/EncabezadoLista'
import PanelCompartir from './components/PanelCompartir'
import ProgresoLista from './components/ProgresoLista'
import VistaLista from './components/VistaLista'
import useCompartir from './hooks/useCompartir'
import useItems from './hooks/useItems'
import useLista from './hooks/useLista'
import useResponsables from './hooks/useResponsables'
import {
    calcularDatosLista,
    calcularDatosResponsables,
    resolverOpcionesLista
} from './utils/listaDerivados'
import './ListaDetalleScreen.css'

export default function ListaDetalleScreen() {
    const { listaId } = useParams()

    /* Al cambiar de lista se remonta el contenido para no arrastrar estado,
       cargando ni respuestas pendientes de la lista anterior. */
    return <ListaDetalleScreenContenido key={listaId} listaId={listaId} />
}

function ListaDetalleScreenContenido({ listaId }) {
    const [tab, setTab] = useState('etapa1')
    const [tabResponsable, setTabResponsable] = useState('todos')
    const [editandoLista, setEditandoLista] = useState(false)

    const {
        lista,
        cargando,
        error,
        mensaje,
        guardandoPlantilla,
        plantillaCreada,
        itemsOcupados,
        limpiarAvisos,
        setError,
        setMensaje,
        setPlantillaCreada,
        reemplazarLista,
        actualizarListaBase,
        registrarPendiente,
        quitarPendiente,
        resolverPendiente,
        guardarDatosLista,
        reiniciar,
        cargarDeNuevo,
        guardarComoPlantilla
    } = useLista({ listaId, setTab })

    const opciones = useMemo(() => resolverOpcionesLista(lista), [lista])

    const {
        responsablesCatalogo,
        refrescarCatalogoResponsables,
        handleCrearResponsable,
        handleCambiarColorResponsable
    } = useResponsables({
        actualizarListaBase,
        limpiarAvisos,
        setError,
        setMensaje
    })

    const {
        editandoItemId,
        abrirEdicionItem,
        cerrarEdicionItem,
        alternarCheck,
        alternarCheckEvento,
        agregarItemNuevo,
        guardarEdicionItem,
        eliminarItemDeLista
    } = useItems({
        listaId,
        opciones,
        reemplazarLista,
        registrarPendiente,
        quitarPendiente,
        resolverPendiente,
        limpiarAvisos,
        setError,
        setMensaje,
        setPlantillaCreada,
        refrescarCatalogoResponsables,
        setTab
    })

    const {
        mostrarCompartir,
        alternarCompartir,
        errorCompartir,
        setErrorCompartir,
        compartidoOcupadoId,
        compartir,
        cambiarPermiso,
        quitarCompartido
    } = useCompartir({
        listaId,
        reemplazarLista,
        limpiarAvisos,
        setError,
        setMensaje,
        setPlantillaCreada
    })

    const datosLista = useMemo(
        () => (lista ? calcularDatosLista(lista) : null),
        [lista]
    )

    const itemsFinal = useMemo(() => {
        if (!datosLista) return []
        return opciones.cargar ? datosLista.itemsEnCarga : datosLista.items
    }, [datosLista, opciones.cargar])

    const datosResponsables = useMemo(
        () => (opciones.responsables ? calcularDatosResponsables(itemsFinal, responsablesCatalogo, tabResponsable) : null),
        [opciones.responsables, itemsFinal, responsablesCatalogo, tabResponsable]
    )

    const abrirEdicionLista = useCallback(() => {
        setEditandoLista(true)
    }, [])

    const cerrarEdicionLista = useCallback(() => {
        setEditandoLista(false)
    }, [])

    const handleGuardarLista = useCallback(async (datos) => {
        const data = await guardarDatosLista(datos)

        if (data.ok) {
            setEditandoLista(false)
        }

        return data
    }, [guardarDatosLista])

    if (cargando) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <div className="empty">Cargando lista...</div>
                </main>
            </div>
        )
    }

    if (!lista) {
        return (
            <div className="app">
                <Encabezado />
                <main className="page">
                    <Link to="/listas" className="back-link">← Volver a mis listas</Link>
                    <div className="alert alert-error">{error || 'No se pudo cargar la lista'}</div>
                </main>
            </div>
        )
    }

    const {
        resumen,
        itemsCompra,
        comprados,
        itemsEnCarga,
        cargados,
        porcentajeComprar,
        porcentajeCarga,
        hayMarcasLista,
        rol,
        esCreador,
        puedeEditar,
        compartidos,
        creador
    } = datosLista

    return (
        <div className="app">
            <Encabezado />

            <main className="page">
                <Link to="/listas" className="back-link">← Volver a mis listas</Link>

                <EncabezadoLista
                    lista={lista}
                    opciones={opciones}
                    esCreador={esCreador}
                    puedeEditar={puedeEditar}
                    rol={rol}
                    compartidos={compartidos}
                    creador={creador}
                    resumen={resumen}
                    hayMarcasLista={hayMarcasLista}
                    cargados={cargados}
                    guardandoPlantilla={guardandoPlantilla}
                    mostrarCompartir={mostrarCompartir}
                    onToggleCompartir={alternarCompartir}
                    onAbrirEdicionLista={abrirEdicionLista}
                    onReiniciar={reiniciar}
                    onCargarDeNuevo={cargarDeNuevo}
                    onGuardarComoPlantilla={guardarComoPlantilla}
                />

                {error && <div className="alert alert-error mb-12">{error}</div>}

                {mensaje && (
                    <div className="alert alert-success mb-12">
                        {mensaje}{' '}
                        {plantillaCreada && (
                            <Link to={`/plantillas/${plantillaCreada._id}`} className="strong">
                                Ver plantilla →
                            </Link>
                        )}
                    </div>
                )}

                {!puedeEditar && (
                    <div className="alert alert-info mb-12">
                        Tenés permiso para <span className="strong">agregar ítems nuevos</span> a esta lista.
                        No podés editar ni eliminar los ítems existentes, marcar checks ni cambiar los datos de la lista.
                    </div>
                )}

                {esCreador && (
                    <PanelCompartir
                        visible={mostrarCompartir}
                        compartidos={compartidos}
                        compartidoOcupadoId={compartidoOcupadoId}
                        errorCompartir={errorCompartir}
                        setErrorCompartir={setErrorCompartir}
                        onCompartir={compartir}
                        onCambiarPermiso={cambiarPermiso}
                        onQuitarCompartido={quitarCompartido}
                    />
                )}

                <ProgresoLista
                    lista={lista}
                    opciones={opciones}
                    resumen={resumen}
                    itemsCompra={itemsCompra}
                    comprados={comprados}
                    itemsEnCarga={itemsEnCarga}
                    cargados={cargados}
                    porcentajeComprar={porcentajeComprar}
                    porcentajeCarga={porcentajeCarga}
                />

                {editandoLista && puedeEditar && (
                    <EditarListaForm
                        lista={lista}
                        opciones={opciones}
                        onGuardar={handleGuardarLista}
                        onCancelar={cerrarEdicionLista}
                    />
                )}

                <AgregarItemForm
                    opciones={opciones}
                    onAgregarItem={agregarItemNuevo}
                    responsablesCatalogo={responsablesCatalogo}
                    onCrearResponsable={handleCrearResponsable}
                    onCambiarColorResponsable={handleCambiarColorResponsable}
                />

                <VistaLista
                    lista={lista}
                    opciones={opciones}
                    datos={datosLista}
                    datosResponsables={datosResponsables}
                    tab={tab}
                    setTab={setTab}
                    setTabResponsable={setTabResponsable}
                    puedeEditar={puedeEditar}
                    responsablesCatalogo={responsablesCatalogo}
                    itemsOcupados={itemsOcupados}
                    editandoItemId={editandoItemId}
                    onToggleItem={alternarCheck}
                    onToggleEvento={alternarCheckEvento}
                    onAbrirEdicionItem={abrirEdicionItem}
                    onCerrarEdicionItem={cerrarEdicionItem}
                    onGuardarEdicionItem={guardarEdicionItem}
                    onEliminarItem={eliminarItemDeLista}
                    onCrearResponsable={handleCrearResponsable}
                    onCambiarColorResponsable={handleCambiarColorResponsable}
                />
            </main>
        </div>
    )
}
