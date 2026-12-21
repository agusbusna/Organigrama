import nodemailer from "nodemailer";
import ENVIRONMENT from "./environment.config.js";


const mailerTransport = nodemailer.createTransport({
    service: "gmail",
    auth: {
        pass: ENVIRONMENT.GM_PASSWORD,
        user: ENVIRONMENT.GM_USERNAME
    }
})


export default mailerTransport