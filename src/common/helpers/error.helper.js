import { responseError } from "./response.helper";
import { statusCodes } from "./statusCode.helper";
import { ZodError } from "zod";

export class AppError extends Error {
    constructor(message, statusCode = statusCodes.BAD_REQUEST, errors = null) {
        super(message);
        this.statusCode = statusCode;
        this.errors = errors;
    }
}

// Không tìm thấy tài nguyên
export class NotFoundException extends Error {
    constructor(message = "NotFoundException") {
        super(message);
        this.statusCode = statusCodes.NOT_FOUND;
    }
}

// refresh token || không đủ quyền
export class ForbiddenException extends Error {
    constructor(message = "ForbiddenException") {
        super(message);
        this.statusCode = statusCodes.FORBIDDEN;
    }
}

// logout || chưa xác thực
export class UnAuthorizedException extends Error {
    constructor(message = "UnAuthorizedException") {
        super(message);
        this.statusCode = statusCodes.UNAUTHORIZED;
    }
}

const errorHandler = (err, req, res, next) => {
    if (err instanceof ZodError) {
        const resErr = responseError("Dữ liệu không hợp lệ", 400, err?.stack);
        return res.status(resErr.statusCode).json(resErr);
    }
    if (err?.type === "entity.parse.failed") {
        const resErr = responseError("Body JSON không hợp lệ", 400, err?.stack);
        return res.status(resErr.statusCode).json(resErr);
    }
    if (err?.name === "MulterError") {
        const tooBig = err.code === "LIMIT_FILE_SIZE";
        const resErr = responseError(
            tooBig
                ? "File vượt quá dung lượng cho phép (5MB)"
                : `Upload lỗi: ${err.message}`,
            tooBig ? 413 : 400,
        );
        return res.status(resErr.statusCode).json(resErr);
    }
    if (err.code === "23505") {
        const resErr = responseError(
            "Dữ liệu đã tồn tại (trùng mã hoặc giá trị duy nhất)",
            409,
            err?.stack,
        );
        return res.status(resErr.statusCode).json(resErr);
    }
    if (err.code === "23503") {
        const resErr = responseError(
            "Dữ liệu tham chiếu không tồn tại hoặc đang được sử dụng",
            400,
            err?.stack,
        );
        return res.status(resErr.statusCode).json(resErr);
    }
    if (err.code === "23514") {
        const resErr = responseError(
            `Vi phạm ràng buộc dữ liệu: ${err.constraint || err.message}`,
            400,
            err?.stack,
        );
        return res.status(resErr.statusCode).json(resErr);
    }
    if (err?.code === "22P02") {
        const resErr = responseError(
            "Giá trị tham số không đúng định dạng",
            400,
        );
        return res.status(resErr.statusCode).json(resErr);
    }
    const resErr = responseError(err?.message, err?.statusCode, err?.stack);
    return res.status(resErr.statusCode).json(resErr);
};
export default errorHandler;
