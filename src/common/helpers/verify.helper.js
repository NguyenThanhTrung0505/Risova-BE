import jwt from "jsonwebtoken";
import { ForbiddenException, UnAuthorizedException } from "./error.helper";
import authRepository from "../../repository/auth.repository.js";

const verifyToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            throw new UnAuthorizedException("Bạn chưa đăng nhập!");
        }
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ["HS256"],
        });
        const user = await authRepository.findUserById(decoded.id);
        if (!user || !user.isActive) {
            throw new UnAuthorizedException(
                "Tài khoản không tồn tại hoặc đã bị vô hiệu hóa!",
            );
        }
        req.user = {
            id: user.id,
            email: user.email,
            role: user.role,
            fullName: user.fullName,
            mustChangePassword: user.mustChangePassword,
        };
        if (user.mustChangePassword) {
            const allowed =
                (req.method === "GET" &&
                    req.originalUrl.split("?")[0].endsWith("/users/me")) ||
                req.originalUrl.split("?")[0].endsWith("/users/me/password");
            if (!allowed) {
                throw new ForbiddenException(
                    "Bạn cần đổi mật khẩu trước khi tiếp tục sử dụng hệ thống",
                );
            }
        }
        next();
    } catch (error) {
        if (
            error instanceof UnAuthorizedException ||
            error instanceof ForbiddenException
        ) {
            return next(error);
        }
        if (
            error?.name === "JsonWebTokenError" ||
            error?.name === "TokenExpiredError" ||
            error?.name === "NotBeforeError"
        ) {
            return next(
                new UnAuthorizedException(
                    "Token không hợp lệ hoặc đã hết hạn!",
                ),
            );
        }
        return next(error);
    }
};

export default verifyToken;
