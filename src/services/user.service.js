import bcrypt from "bcrypt";
import crypto from "crypto";
import userRepository from "../repository/user.repository.js";
import {
    AppError,
    NotFoundException,
    ForbiddenException,
} from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import { withTransaction } from "../prisma/withTransaction.js";
import { recordAudit } from "../common/helpers/audit.helper.js";
import { createNotification } from "../common/helpers/notification.helper.js";

const BCRYPT_ROUNDS = 10;

const sanitizeUser = (user) => {
    if (!user) return null;
    const { passwordHash, ...safeUser } = user;
    return safeUser;
};

const mustExist = async (userId) => {
    const user = await userRepository.findById(userId);
    if (!user) throw new NotFoundException("Không tìm thấy người dùng");
    return user;
};

const userService = {
    getProfile: async (userId) => {
        await mustExist(userId);
        return sanitizeUser(await userRepository.getAllUserSpecialties(userId));
    },

    getMeDirectory: async () => {
        return await userRepository.getDirectory();
    },

    updateProfile: async ({ data, userId, ip }) => {
        const user = await mustExist(userId);
        const patch = {};
        if (data.fullName !== undefined) patch.fullName = data.fullName;
        if (data.email !== undefined) patch.email = data.email;
        if (data.phone !== undefined) patch.phone = data.phone || null;
        if (Object.keys(patch).length === 0) {
            throw new AppError("Không có dữ liệu nào để cập nhật", 400);
        }
        await withTransaction(async (tx) => {
            await userRepository.updateUser(userId, patch, tx);
            await recordAudit(
                {
                    userId,
                    action: "UPDATE_PROFILE",
                    entityType: "USER",
                    entityId: userId,
                    oldValue: {
                        fullName: user.fullName,
                        email: user.email,
                        phone: user.phone,
                    },
                    newValue: patch,
                    ipAddress: ip,
                },
                tx,
            );
        });
        return sanitizeUser(await userRepository.findById(userId));
    },

    changePassword: async (userId, { oldPassword, newPassword }, ip) => {
        const user = await mustExist(userId);
        const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
        if (!isMatch) throw new AppError("Mật khẩu cũ không chính xác", 400);

        const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
        await withTransaction(async (tx) => {
            await userRepository.updateUser(
                userId,
                { passwordHash, mustChangePassword: false },
                tx,
            );
            await recordAudit(
                {
                    userId: userId,
                    action: "CHANGE_PASSWORD",
                    entityType: "USER",
                    entityId: userId,
                    ipAddress: ip,
                },
                tx,
            );
        });
    },

    getUsers: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const { rows, total } = await userRepository.findAll({
            role: query.role,
            isActive: query.isActive,
            isAvailable: query.isAvailable,
            search: query.search,
            limit,
            offset,
        });
        return formatPaginated(rows.map(sanitizeUser), total, page, limit);
    },

    getOneUser: async (userId) => {
        await mustExist(userId);
        return sanitizeUser(await userRepository.getAllUserSpecialties(userId));
    },

    updateUser: async (actor, userId, data, ip) => {
        const user = await mustExist(userId);
        const { specialties, ...fields } = data;
        if (actor.role !== "ADMIN") {
            if (user.role === "ADMIN" || fields.role === "ADMIN") {
                throw new ForbiddenException(
                    "Chỉ ADMIN mới được thao tác với tài khoản ADMIN",
                );
            }
        }
        if (Number(actor.id) === Number(userId)) {
            if (fields.isActive === false)
                throw new AppError(
                    "Không thể tự vô hiệu hóa tài khoản của mình",
                    400,
                );
            if (fields.role !== undefined && fields.role !== user.role)
                throw new AppError("Không thể tự đổi vai trò của mình", 400);
        }

        const payload = {};
        if (data.employeeCode !== undefined)
            payload.employeeCode = data.employeeCode;
        if (data.fullName !== undefined) payload.fullName = data.fullName;
        if (data.email !== undefined) payload.email = data.email;
        if (data.phone !== undefined)
            payload.phone = data.phone === "" ? null : data.phone;
        if (data.isActive !== undefined) payload.isActive = data.isActive;
        if (data.isAvailable !== undefined)
            payload.isAvailable = data.isAvailable;
        if (data.role !== undefined) payload.role = data.role;

        const roleChanged =
            payload.role !== undefined && payload.role !== user.role;

        if (Object.keys(payload).length === 0 && !specialties) {
            throw new AppError("Không có dữ liệu nào để cập nhật", 400);
        }

        await withTransaction(async (tx) => {
            if (Object.keys(payload).length) {
                await userRepository.updateUser(userId, payload, tx);
            }
            if (specialties) {
                await userRepository.replaceSpecialties(
                    userId,
                    specialties,
                    tx,
                );
            }
            await recordAudit(
                {
                    userId: actor.id,
                    action: roleChanged ? "CHANGE_ROLE" : "UPDATE_USER",
                    entityType: "USER",
                    entityId: userId,
                    oldValue: {
                        role: user.role,
                        isActive: user.isActive,
                        isAvailable: user.isAvailable,
                    },
                    newValue: { ...data, specialties },
                    ipAddress: ip,
                },
                tx,
            );
            if (payload.isActive === false && user.isActive) {
                await createNotification(
                    {
                        userId: actor.id,
                        title: "Đã vô hiệu hóa tài khoản",
                        body: `Tài khoản ${user.employeeCode} đã bị vô hiệu hóa`,
                        type: "USER_DEACTIVATED",
                        refType: "USER",
                        refId: Number(userId),
                    },
                    tx,
                );
            }
        });
        return sanitizeUser(await userRepository.findById(userId));
    },

    setTechnicianSpecialty: async (
        actor,
        userId,
        { specialtyId, skillLevel },
        ip,
    ) => {
        const user = await mustExist(userId);
        if (user.role !== "TECHNICIAN") {
            throw new AppError(
                "Chỉ gán chuyên môn kỹ thuật cho role TECHNICIAN",
                400,
            );
        }
        const result = await userRepository.assignSpecialty({
            userId,
            specialtyId,
            skillLevel,
        });
        await recordAudit({
            userId: actor.id,
            action: "ASSIGN_SPECIALTY",
            entityType: "USER",
            entityId: userId,
            newValue: { specialtyId, skillLevel },
            ipAddress: ip,
        });
        return result;
    },

    scheduleUserShift: async (actor, { userId, shiftId, workDate }, ip) => {
        await mustExist(userId);
        const result = await userRepository.assignUserShift({
            userId,
            shiftId,
            workDate,
        });
        await recordAudit({
            userId: actor.id,
            action: "ASSIGN_SHIFT",
            entityType: "USER",
            entityId: userId,
            newValue: { shiftId, workDate },
            ipAddress: ip,
        });
        await createNotification({
            userId: Number(userId),
            title: "Bạn được phân ca làm việc",
            body: `Ca làm việc ngày ${workDate} đã được cập nhật`,
            type: "SHIFT_ASSIGNED",
            refType: "USER_SHIFT",
            refId: result?.id ?? null,
        });
        return result;
    },

    register: async (actor, data, ip) => {
        const { password, specialties, ...fields } = data;
        const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        const user = await withTransaction(async (tx) => {
            const created = await userRepository.register(
                { ...fields, passwordHash, mustChangePassword: true },
                tx,
            );
            if (specialties?.length) {
                await userRepository.replaceSpecialties(
                    created.id,
                    specialties,
                    tx,
                );
            }
            await recordAudit(
                {
                    userId: actor.id,
                    action: "CREATE_USER",
                    entityType: "USER",
                    entityId: created.id,
                    newValue: {
                        employeeCode: fields.employeeCode,
                        email: fields.email,
                        role: fields.role,
                    },
                    ipAddress: ip,
                },
                tx,
            );
            return created;
        });
        return sanitizeUser(user);
    },

    resetPassword: async (actor, userId, ip) => {
        const target = await mustExist(userId);
        if (actor.role !== "ADMIN" && target.role === "ADMIN")
            throw new ForbiddenException("Không được reset mật khẩu ADMIN");
        const temporaryPassword = crypto.randomBytes(9).toString("base64url");
        const passwordHash = await bcrypt.hash(
            temporaryPassword,
            BCRYPT_ROUNDS,
        );
        await withTransaction(async (tx) => {
            await userRepository.updateUser(
                userId,
                {
                    passwordHash,
                    mustChangePassword: true,
                    failedLoginAttempts: 0,
                },
                tx,
            );
            await recordAudit(
                {
                    userId: actor.id,
                    action: "RESET_PASSWORD",
                    entityType: "USER",
                    entityId: userId,
                    ipAddress: ip,
                },
                tx,
            );
        });
        return { temporaryPassword };
    },

    removeSpecialty: async (actor, userId, specialtyId, ip) => {
        await mustExist(userId);
        await userRepository.removeSpecialty(userId, specialtyId);
        await recordAudit({
            userId: actor.id,
            action: "REMOVE_SPECIALTY",
            entityType: "USER",
            entityId: userId,
            oldValue: { specialtyId },
            ipAddress: ip,
        });
    },
};

export default userService;
