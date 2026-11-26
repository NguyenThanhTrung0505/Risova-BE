import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import authRepository from "../repository/auth.repository.js";
import crypto from "crypto";
import transporter from "../common/helpers/mailer.helper.js";
import { recordAudit } from "../common/helpers/audit.helper.js";
import {
    AppError,
    UnAuthorizedException,
    ForbiddenException,
} from "../common/helpers/error.helper.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const RESET_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 10;

const FAKE_HASH = bcrypt.hashSync("fake-password-for-timing", BCRYPT_ROUNDS);

const hashOtp = (otp) =>
    crypto
        .createHmac("sha256", process.env.OTP_SECRET)
        .update(otp)
        .digest("hex");

const authService = {
    login: async ({ email, password }, ip) => {
        const user = await authRepository.findUser(email);
        const ok = await bcrypt.compare(
            password,
            user?.passwordHash ?? FAKE_HASH,
        );
        if (!user || !ok) {
            if (user) {
                await authRepository.recordLoginFailure(user);
                await recordAudit({
                    userId: user.id,
                    action: "LOGIN_FAILED",
                    entityType: "USER",
                    entityId: user.id,
                    ipAddress: ip,
                });
            }
            throw new UnAuthorizedException(
                "Email hoặc mật khẩu không chính xác!",
                401,
            );
        }
        if (!user.isActive) {
            throw new ForbiddenException("Tài khoản đã bị vô hiệu hóa!");
        }
        await authRepository.recordLoginSuccess(user.id);
        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role,
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "1d",
                algorithm: "HS256",
            },
        );
        delete user.passwordHash;
        await recordAudit({
            userId: user.id,
            action: "LOGIN",
            entityType: "USER",
            entityId: user.id,
            ipAddress: ip,
        });
        return { user, token };
    },

    forgotPassword: async (email, ip) => {
        const user = await authRepository.findUser(email);
        if (!user || !user.isActive) return;
        const existing = await authRepository.findPasswordForget(user.id);
        if (
            existing &&
            Date.now() - new Date(existing.lastSentAt).getTime() <
                RESEND_COOLDOWN_MS
        ) {
            throw new AppError("Vui lòng chờ 60 giây trước khi gửi lại", 429);
        }
        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = hashOtp(otp);
        await authRepository.saveOtp({
            userId: user.id,
            tokenHash: otpHash,
            expiresAt: new Date(Date.now() + OTP_TTL_MS),
        });
        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: user.email,
            subject: "Xác nhận đặt lại mật khẩu CMMS",
            html: `
                <h2>Xác nhận đặt lại mật khẩu</h2>
                <p>Mã OTP của bạn là:</p>
                <h1>${otp}</h1>
                <p>Mã có hiệu lực trong 5 phút.</p>
                <p>Không chia sẻ mã này với bất kỳ ai.</p>
            `,
        });
        await recordAudit({
            userId: user.id,
            action: "FORGOT_PASSWORD_REQUEST",
            entityType: "USER",
            entityId: user.id,
            ipAddress: ip,
        });
    },

    verifyOtp: async ({ email, otp }, ip) => {
        const invalid = () =>
            new AppError("OTP không hợp lệ hoặc đã hết hạn", 400);
        const user = await authRepository.findUser(email);
        if (!user || !user.isActive) throw invalid();
        const record = await authRepository.findPasswordForget(user.id);
        if (!record || record.isUsed || new Date(record.expiresAt) < new Date())
            throw invalid();

        if (record.failedAttempts >= MAX_OTP_ATTEMPTS) {
            throw new AppError(
                "Bạn đã nhập sai quá nhiều lần, vui lòng yêu cầu mã mới",
                429,
            );
        }
        const a = Buffer.from(hashOtp(otp));
        const b = Buffer.from(record.tokenHash);
        const match = a.length === b.length && crypto.timingSafeEqual(a, b);

        if (!match) {
            await authRepository.increaseFailedAttempts(record);
            throw invalid();
        }
        const resetToken = crypto.randomBytes(32).toString("hex");
        await authRepository.saveResetToken(user.id, {
            resetTokenHash: crypto
                .createHash("sha256")
                .update(resetToken)
                .digest("hex"),
            resetExpiresAt: new Date(Date.now() + RESET_TTL_MS),
        });
        return { resetToken };
    },
    resetPassword: async ({ resetToken, newPassword }, ip) => {
        const invalid = () =>
            new AppError(
                "Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn",
                400,
            );

        const tokenHash = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");
        const record = await authRepository.findByResetTokenHash(tokenHash);

        if (
            !record ||
            !record.isUsed ||
            !record.resetExpiresAt ||
            new Date(record.resetExpiresAt) < new Date()
        ) {
            throw invalid();
        }

        const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
        await authRepository.updatePassword(record.userId, passwordHash);
        await authRepository.deleteByUserId(record.userId);
        await recordAudit({
            userId: record.userId,
            action: "RESET_PASSWORD_SELF",
            entityType: "USER",
            entityId: record.userId,
            ipAddress: ip,
        });
    },
};

export default authService;
