import bcrypt from "bcrypt";
import userRepository from "../repository/user.repository.js";
import { AppError, NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";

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
    changePassword: async (userId, { oldPassword, newPassword }) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Người dùng không tồn tại", 404);

        const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
        if (!isMatch) throw new AppError("Mật khẩu cũ không chính xác", 400);

        const passwordHash = await bcrypt.hash(newPassword, 10);
        await userRepository.updateUser(userId, {
            passwordHash,
            mustChangePassword: false,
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
    updateStatus: async (userId, { isActive, isAvailable, role }) => {
        const user = await userRepository.findById(userId);
        if (!user) throw new NotFoundException("Người dùng không tồn tại", 404);

        const payload = {};
        if (isActive !== undefined) payload.isActive = isActive;
        if (isAvailable !== undefined) payload.isAvailable = isAvailable;
        if (role !== undefined) payload.role = role;

        await userRepository.updateUser(userId, payload);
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

    register: async (data) => {
        const passwordHash = await bcrypt.hash(data.password, 10);
        const userData = {
            ...data,
            passwordHash,
        };
        await userRepository.register(userData);
        return data;
    },
    resetPassword: async ({ data, id }) => {
        const user = await userRepository.findById(id);
        if (!user) throw new NotFoundException("Không tìm thấy người dùng");
        const result = await userRepository.resetPassword({ data, id });
        if (!result) {
            throw new AppError("Lỗi hệ thống");
        }
        return true;
    },
};

export default userService;
