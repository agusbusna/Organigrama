/* URL del backend.
   En local usa http://localhost:8080.
   En Vercel se define con la variable de entorno VITE_API_URL. */
export const URL_BACKEND = (
    import.meta.env.VITE_API_URL || 'http://localhost:8080'
).replace(/\/+$/, '')

/* Arma un query string ignorando valores vacios */
export function construirQueryString(parametros = {}) {
    const query = new URLSearchParams()

    Object.entries(parametros).forEach(([clave, valor]) => {
        if (valor !== undefined && valor !== null && valor !== '') {
            query.append(clave, valor)
        }
    })

    const texto = query.toString()
    return texto ? `?${texto}` : ''
}

/* Fetch centralizado: agrega el token de sesion (o de invitado si no hay sesion) y devuelve siempre un JSON con { ok, message, data } */
export async function apiRequest(path, { method = 'GET', body, tokenOverride } = {}) {
    const access_token = tokenOverride !== undefined
        ? tokenOverride
        : (localStorage.getItem('access_token') || localStorage.getItem('guest_token'))
    const headers = {}

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json'
    }

    if (access_token) {
        headers.Authorization = `Bearer ${access_token}`
    }

    try {
        const response = await fetch(URL_BACKEND + path, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined
        })

        let data = null
        try {
            data = await response.json()
        } catch {
            data = null
        }

        if (!data) {
            return {
                ok: false,
                message: 'El servidor devolvió una respuesta inválida'
            }
        }

        return data
    } catch {
        return {
            ok: false,
            message: 'No se pudo conectar con el servidor'
        }
    }
}
