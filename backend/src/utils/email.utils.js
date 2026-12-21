export const ASUNTO_EMAIL_VERIFICACION = "Verifica tu correo electronico";

export function construirHtmlEmailVerificacion(urlVerificacion) {
    return `
        <h1>Verifica tu correo electronico</h1>
        <a href='${urlVerificacion}'>Click aqui</a>
    `;
}
