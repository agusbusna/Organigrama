# Despliegue en Vercel

La app se despliega como **dos proyectos de Vercel** desde el mismo repositorio:

| Proyecto | Carpeta (Root Directory) | Qué corre |
|---|---|---|
| API | `backend` | Express detectado en `src/app.js` (función serverless) |
| Frontend | `Frontend` | React + Vite (sitio estático) |

La base de datos va en **MongoDB Atlas (cluster Free / M0)**. No hace falta Supabase: la app usa Mongoose y Atlas es el equivalente gratuito directo.

---

## 1. Base de datos: MongoDB Atlas

1. Crear cuenta en <https://www.mongodb.com/atlas> y un proyecto.
2. Crear un cluster **Free (M0)** (512 MB, sin tarjeta).
3. En **Database Access**, crear un usuario con permiso `readWrite` (anotar usuario y contraseña).
4. En **Network Access**, agregar la IP `0.0.0.0/0` (las IPs de Vercel son dinámicas).
5. En **Connect → Drivers**, copiar el connection string:
   `mongodb+srv://usuario:clave@cluster0.xxxxx.mongodb.net`
   - No agregar el nombre de la base al final: el backend lo concatena desde `MONGO_DB_NAME`.
   - Si la contraseña tiene caracteres especiales (`@`, `:`, `/`, `#`), hay que URL-encodearlos.

> El cluster Free se pausa si pasa 30 días sin conexiones. Se reactiva desde el panel de Atlas.

---

## 2. API en Vercel

1. En Vercel: **Add New → Project** e importar el repositorio de GitHub.
2. Configurar:
   - **Root Directory:** `backend`
   - **Framework Preset:** Express (Vercel lo detecta solo por `src/app.js`)
   - **Build Command:** dejar vacío
   - **Output Directory:** dejar vacío
3. En **Environment Variables**, cargar:

| Variable | Valor |
|---|---|
| `MONGO_DB_URL` | `mongodb+srv://usuario:clave@cluster0.xxxxx.mongodb.net` |
| `MONGO_DB_NAME` | `2026_UTN_PWA` |
| `JWT_SECRET_KEY` | una clave larga y distinta a la de desarrollo |
| `GM_USERNAME` | correo de Gmail que envía los mails |
| `GM_PASSWORD` | contraseña de aplicación de Gmail |
| `URL_BACKEND` | la URL de la API (se completa después del primer deploy) |
| `CORS_ORIGINS` | la URL del frontend (se completa después del deploy del frontend) |

4. **Deploy** y anotar la URL, por ejemplo `https://organigrama-api.vercel.app`.
5. Verificar `https://organigrama-api.vercel.app/api/status` → debe responder `{"ok":true}`.
6. Volver a **Settings → Environment Variables** y cargar `URL_BACKEND` con esa URL (se usa en el link del mail de verificación). Redeplegar para aplicar el cambio.

> `PORT` no se carga: Vercel lo maneja internamente.

---

## 3. Frontend en Vercel

1. **Add New → Project** e importar el mismo repositorio.
2. Configurar:
   - **Root Directory:** `Frontend` (la F mayúscula importa)
   - **Framework Preset:** Vite (build `npm run build`, salida `dist`)
3. En **Environment Variables**:

| Variable | Valor |
|---|---|
| `VITE_API_URL` | `https://organigrama-api.vercel.app` |

4. **Deploy** y anotar la URL, por ejemplo `https://organigrama.vercel.app`.
5. Volver al proyecto de la API y cargar `CORS_ORIGINS` con la URL del frontend. Redeplegar.

> `VITE_API_URL` se inyecta en tiempo de build: si cambia la URL de la API, hay que redeployar el frontend.

---

## 4. Verificación

1. `GET /api/status` en la API → `{"ok":true}`.
2. Abrir el frontend, registrarse y verificar el mail.
3. Login, crear una lista y una cuenta clara.
4. Si el registro devuelve error 500 al enviar el mail, revisar `GM_USERNAME` / `GM_PASSWORD` (Gmail requiere contraseña de aplicación con 2FA activo). Vercel permite SMTP saliente; si Gmail sigue fallando, se puede cambiar el envío a una API HTTP gratuita (Brevo: 300 mails/día verificando el remitente; Resend: 3.000/mes, requiere dominio verificado para enviar a cualquier destinatario). Ojo: si el mail falla después de crear el usuario, borrarlo desde Atlas antes de reintentar el registro.
5. Si una ruta del frontend como `/listas/123` da 404 al recargar, confirmar que `Frontend/vercel.json` esté presente (hace el fallback de SPA a `index.html`).

---

## 5. Desarrollo local (sin cambios)

```bash
# API
cd backend
npm install
npm run dev        # http://localhost:8080

# Frontend (otra terminal)
cd Frontend
npm install
npm run dev        # http://localhost:5173
```

- El backend lee `backend/.env` (copiar `backend/.env.example`).
- El frontend usa `http://localhost:8080` si no existe `VITE_API_URL` (copiar `Frontend/.env.example` a `.env.local` si se quiere apuntar a otra API).
- `npm start` en `backend` levanta el servidor sin watch (para hosts Node tradicionales).

---

## Notas y límites

- **Plan Hobby de Vercel:** uso personal / no comercial, 1M invocaciones y 4 CPU-h por mes, funciones de hasta 300 s, cuerpos de hasta 4,5 MB. Para este proyecto sobra.
- **Sin sleep:** a diferencia de Render, las funciones de Vercel no se duermen; solo hay un cold start de ~1 s cuando no hay instancias calientes.
- **Conexión a Mongo:** `src/config/mongoDB.config.js` cachea la conexión entre invocaciones para no abrir una por request.
- **CORS:** si `CORS_ORIGINS` queda vacío se permite cualquier origen. En producción conviene restringirlo a la URL del frontend.
- **No subir `.env`:** ya está en `.gitignore`. Usar `.env.example` como referencia.
- **Región:** por defecto las funciones corren en `iad1` (Washington). Conviene crear el cluster de Atlas en AWS `us-east-1` para que la latencia sea baja.
