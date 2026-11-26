import { responseSuccess } from "../common/helpers/response.helper.js";
import authService from "../services/auth.service.js";

const authController = {
    login: async (req, res, next) => {
        try {
            const results = await authService.login(req.body, req.ip);
            const resData = responseSuccess(results, "Đăng nhập thành công");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    forgotPassword: async (req, res, next) => {
        try {
            await authService.forgotPassword(req.body.email, req.ip);
            const resData = responseSuccess(
                null,
                "Nếu email tồn tại, mã OTP sẽ được gửi.",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    verifyOtp: async (req, res, next) => {
        try {
            const { email, otp } = req.body;
            const { resetToken } = await authService.verifyOtp(
                { email, otp },
                req.ip,
            );
            const resData = responseSuccess(
                { resetToken },
                "Xác thực OTP thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    resetPassword: async (req, res, next) => {
        try {
            const { resetToken, newPassword } = req.body;
            await authService.resetPassword(
                { resetToken, newPassword },
                req.ip,
            );
            const resData = responseSuccess(null, "Đổi mật khẩu thành công!");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default authController;
