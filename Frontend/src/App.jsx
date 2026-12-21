import { Route, Routes } from 'react-router'
import LoginScreen from './Screens/LoginScreen/LoginScreen'
import HomeScreen from './Screens/HomeScreen/HomeScreen'
import RegisterScreen from './Screens/RegisterScreen/RegisterScreen'
import EspaciosScreen from './Screens/EspaciosScreen/EspaciosScreen'
import EspacioDetalleScreen from './Screens/EspacioDetalleScreen/EspacioDetalleScreen'
import InvitacionScreen from './Screens/InvitacionScreen/InvitacionScreen'
import ListasScreen from './Screens/ListasScreen/ListasScreen'
import ListaDetalleScreen from './Screens/ListaDetalleScreen/ListaDetalleScreen'
import PlantillasScreen from './Screens/PlantillasScreen/PlantillasScreen'
import PlantillaDetalleScreen from './Screens/PlantillaDetalleScreen/PlantillaDetalleScreen'
import CuentasClarasScreen from './Screens/CuentasClarasScreen/CuentasClarasScreen'
import GrupoCuentasClarasScreen from './Screens/GrupoCuentasClarasScreen/GrupoCuentasClarasScreen'
import AuthMiddelware, { EspacioAccessMiddleware } from './middelware/AuthMiddelware'

export default function App() {
  return (
    <Routes>
      <Route path='/' element={<LoginScreen />} />
      <Route path='/login' element={<LoginScreen />} />
      <Route path='/register' element={<RegisterScreen />} />
      <Route path='/invitacion/:token' element={<InvitacionScreen />} />

      {/* Accesible tanto por usuarios registrados como por invitados (limitado a su Espacio) */}
      <Route element={<EspacioAccessMiddleware />}>
        <Route path='/espacios/:espacioId' element={<EspacioDetalleScreen />} />
      </Route>

      {/* Solo usuarios registrados */}
      <Route element={<AuthMiddelware />}>
        <Route path='/home' element={<HomeScreen />} />
        <Route path='/espacios' element={<EspaciosScreen />} />
        <Route path='/listas' element={<ListasScreen />} />
        <Route path='/listas/:listaId' element={<ListaDetalleScreen />} />
        <Route path='/plantillas' element={<PlantillasScreen />} />
        <Route path='/plantillas/:plantillaId' element={<PlantillaDetalleScreen />} />
        <Route path='/cuentas-claras' element={<CuentasClarasScreen />} />
        <Route path='/cuentas-claras/:grupoId' element={<GrupoCuentasClarasScreen />} />
      </Route>
    </Routes>
  )
}
