import express from "express";
import rateLimit from "express-rate-limit";
import authController from "../controllers/auth.controller.js";

const authRouter = express.Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        status: "error",
        statusCode: 429,
        message: "Quá nhiều lần thử, vui lòng thử lại sau 15 phút",
    },
});

const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        status: "error",
        statusCode: 429,
        message: "Quá nhiều lần thử, vui lòng thử lại sau 15 phút",
    },
});
/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Đăng nhập hệ thống
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@risova.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Đăng nhập thành công, trả về accessToken
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Sai email hoặc mật khẩu
 *       429:
 *         description: Quá số lần đăng nhập cho phép (Rate limit)
 */
authRouter.post("/login", loginLimiter, authController.login);
/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Gửi mã OTP đặt lại mật khẩu qua email
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@risova.com
 *     responses:
 *       200:
 *         description: Đã gửi mã OTP tới email
 *       404:
 *         description: Không tìm thấy tài khoản với email này
 *       429:
 *         description: Gửi yêu cầu OTP quá nhanh (Rate limit)
 */
authRouter.post("/forgot-password", otpLimiter, authController.forgotPassword);
/**
 * @swagger
 * /api/auth/verify-otp:
 *   post:
 *     summary: Xác thực mã OTP
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - otp
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@risova.com
 *               otp:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Xác thực OTP thành công
 *       400:
 *         description: Mã OTP không chính xác hoặc đã hết hạn
 *       429:
 *         description: Thử OTP quá số lần cho phép (Rate limit)
 */
authRouter.post("/verify-otp", otpLimiter, authController.verifyOtp);
/**
 * @swagger
 * /api/auth/reset-password:
 *   post:
 *     summary: Đặt lại mật khẩu mới sau khi xác thực OTP
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - otp
 *               - newPassword
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@risova.com
 *               otp:
 *                 type: string
 *                 example: "123456"
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 example: "NewPass@123"
 *     responses:
 *       200:
 *         description: Đặt lại mật khẩu thành công
 *       400:
 *         description: Dữ liệu không hợp lệ hoặc OTP hết hạn
 *       429:
 *         description: Thao tác quá số lần cho phép (Rate limit)
 */
authRouter.post("/reset-password", otpLimiter, authController.resetPassword);

export default authRouter;
