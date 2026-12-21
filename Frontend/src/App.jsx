import { Route, Routes } from 'react-router'
import LoginScreen from './Screens/LoginScreen/LoginScreen'
import HomeScreen from './Screens/HomeScreen/HomeScreen'
import RegisterScreen from './Screens/RegisterScreen/RegisterScreen'
import ListasScreen from './Screens/ListasScreen/ListasScreen'
import ListaDetalleScreen from './Screens/ListaDetalleScreen/ListaDetalleScreen'
import PlantillasScreen from './Screens/PlantillasScreen/PlantillasScreen'
import PlantillaDetalleScreen from './Screens/PlantillaDetalleScreen/PlantillaDetalleScreen'
import CuentasClarasScreen from './Screens/CuentasClarasScreen/CuentasClarasScreen'
import GrupoCuentasClarasScreen from './Screens/GrupoCuentasClarasScreen/GrupoCuentasClarasScreen'
import AuthMiddelware from './middelware/AuthMiddelware'

export default function App() {
  return (

    <Routes>
      <Route path= '/' element= {<LoginScreen/>}/>
      <Route path= '/login' element= {<LoginScreen/>}/>
      <Route path= '/register' element= {<RegisterScreen/>}/>
      <Route element= {<AuthMiddelware/>}>
        <Route path= '/home' element= {<HomeScreen/>}/>
        <Route path= '/listas' element= {<ListasScreen/>}/>
        <Route path= '/listas/:listaId' element= {<ListaDetalleScreen/>}/>
        <Route path= '/plantillas' element= {<PlantillasScreen/>}/>
        <Route path= '/plantillas/:plantillaId' element= {<PlantillaDetalleScreen/>}/>
        <Route path= '/cuentas-claras' element= {<CuentasClarasScreen/>}/>
        <Route path= '/cuentas-claras/:grupoId' element= {<GrupoCuentasClarasScreen/>}/>
      </Route>
    </Routes>

  )
}
