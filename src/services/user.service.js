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

const sanitizeUser = (user) => {
    if (!user) return null;
    const { passwordHash, ...safeUser } = user;
    return safeUser;
};

const userService = {
    getProfile: async (userId) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Không tìm thấy người dùng");
        const result = await userRepository.getAllUserSpecialties(userId);
        return sanitizeUser(result);
    },
    getMeDirectory: async (userId) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Không tìm thấy người dùng");
        const result = await userRepository.getMeDirectory(userId);
        return sanitizeUser(result);
    },
    updateProfile: async ({ data, userId }) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Không tìm thấy người dùng");
        const result = await userRepository.updateProfile({ data, userId });
        return sanitizeUser(result);
    },
    changePassword: async (userId, { oldPassword, newPassword }, ip) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Người dùng không tồn tại", 404);

        const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
        if (!isMatch) throw new AppError("Mật khẩu cũ không chính xác", 400);

        const passwordHash = await bcrypt.hash(newPassword, 10);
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
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Không tìm thấy người dùng");
        const result = await userRepository.getAllUserSpecialties(userId);
        return sanitizeUser(result);
    },
    updateUser: async (
        userId,
        { isActive, isAvailable, role, specialties },
        ip,
    ) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Người dùng không tồn tại", 404);

        const payload = {};
        if (isActive !== undefined) payload.isActive = isActive;
        if (isAvailable !== undefined) payload.isAvailable = isAvailable;
        if (role !== undefined) payload.role = role;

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
                    userId: userId,
                    action: roleChanged ? "CHANGE_ROLE" : "UPDATE_USER",
                    entityType: "USER",
                    entityId: userId,
                    oldValue: {
                        role: target.role,
                        isActive: target.isActive,
                        isAvailable: target.isAvailable,
                    },
                    newValue: { ...data, specialties },
                    ipAddress: ip,
                },
                tx,
            );
        });
        return sanitizeUser(await userRepository.findById(userId));
    },
    setTechnicianSpecialty: async (userId, { specialtyId, skillLevel }) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Người dùng không tồn tại", 404);
        if (user.role !== "TECHNICIAN") {
            throw new AppError(
                "Chỉ gán chuyên môn kỹ thuật cho role TECHNICIAN",
                400,
            );
        }
        return await userRepository.assignSpecialty({
            userId,
            specialtyId,
            skillLevel,
        });
    },
    scheduleUserShift: async ({ userId, shiftId, workDate }) => {
        return await userRepository.assignUserShift({
            userId,
            shiftId,
            workDate,
        });
    },

    register: async (actor, data, ip) => {
        const passwordHash = await bcrypt.hash(data.password, 10);
        await withTransaction(async (tx) => {
            const user = await userRepository.register(
                { ...data, passwordHash, mustChangePassword: true },
                tx,
            );
            if (data.specialties?.length) {
                await userRepository.replaceSpecialties(
                    user.id,
                    data.specialties,
                    tx,
                );
            }
            await recordAudit(
                {
                    userId: actor.id,
                    action: "CREATE_USER",
                    entityType: "USER",
                    entityId: user.id,
                    newValue: {
                        employeeCode: data.employeeCode,
                        email: data.email,
                        role: data.role,
                    },
                    ipAddress: ip,
                },
                tx,
            );
            return user;
        });
        delete data.password;
        return data;
    },
    resetPassword: async (actor, userId, ip) => {
        const target = await userRepository.findById(userId);
        if (!target) throw new NotFoundException("Không tìm thấy người dùng");

        const temporaryPassword = crypto.randomBytes(9).toString("base64url");
        const passwordHash = await bcrypt.hash(temporaryPassword, 10);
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

    removeSpecialty: async (userId, specialtyId) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Người dùng không tồn tại");
        await userRepository.removeSpecialty(userId, specialtyId);
    },
};

export default userService;
