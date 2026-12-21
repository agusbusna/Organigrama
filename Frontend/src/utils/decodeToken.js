/* Decodifica el payload de un JWT (JSON en base64url) sin validar la firma.
   La firma la valida el backend; acá solo leemos los datos de sesión. */
export function decodeToken(token) {
    try {
        const payload = token.split('.')[1]
        if (!payload) return null

        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
        const base64ConPadding = base64.padEnd(
            base64.length + (4 - (base64.length % 4)) % 4,
            '='
        )

        const binary = atob(base64ConPadding)
        const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
        return JSON.parse(new TextDecoder().decode(bytes))
    } catch {
        return null
    }
}

export default decodeToken
