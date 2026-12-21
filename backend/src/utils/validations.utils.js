export function validarEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email.trim());
}

export function normalizarEmail(email) {
    return String(email).trim().toLowerCase();
}

export function validarStringRequerido(string){
    const condicion = string && typeof string === "string" && string.trim() !== ""
    return condicion
}

export function esObjectIdValido(id) {
    return typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id)
}

export function redondear2(numero) {
    return Math.round((Number(numero) + Number.EPSILON) * 100) / 100
}

export function escaparRegex(texto) {
    return String(texto).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
