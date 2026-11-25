import crypto from "crypto";
import { AppError, UnAuthorizedException } from "../helpers/error.helper.js";

const digest = (value) =>
    crypto.createHash("sha256").update(String(value)).digest();

export const deviceAuth = (req, res, next) => {
    const expected = process.env.IOT_API_KEY;
    if (!expected) {
        return next(new AppError("Máy chủ chưa cấu hình IOT_API_KEY", 503));
    }
    const provided = req.headers["x-api-key"];
    if (
        !provided ||
        !crypto.timingSafeEqual(digest(provided), digest(expected))
    ) {
        return next(new UnAuthorizedException("API key thiết bị không hợp lệ"));
    }
    next();
};

//check key
