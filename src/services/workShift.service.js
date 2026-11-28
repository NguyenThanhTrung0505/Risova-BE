import { AppError, NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import workShiftRepository from "../repository/workShift.repository.js";

const workShiftService = {
    getAll: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const [data, total] = await Promise.all([
            workShiftRepository.getAll({ limit, offset }),
            workShiftRepository.count(),
        ]);
        return formatPaginated(data ?? [], total, page, limit);
    },
    createWorkShift: async (data) => {
        const specialties = await workShiftRepository.createWorkShift(data);
        const result = await workShiftRepository.findOne(specialties.id);
        if (!result) {
            throw new AppError("Lỗi hệ thống");
        }
        return result;
    },
    updateWorkShift: async ({ data, id }) => {
        const result = await workShiftRepository.findOne(id);
        if (!result) throw new NotFoundException("Ca làm việc không tồn tại");
        const resData = await workShiftRepository.updateWorkShift({
            data,
            id,
        });
        if (!resData) {
            throw new AppError("Lỗi hệ thống");
        }
        return resData;
    },
    deleteWorkShift: async (id) => {
        const result = await workShiftRepository.findOne(id);
        if (!result) throw new NotFoundException("Ca làm việc không tồn tại");
        const resData = await workShiftRepository.deleteWorkShift(id);
        if (!resData) {
            throw new AppError("Ca làm việc đang được sử dụng không thể xóa");
        }
        return true;
    },

    getUserWorkShift: async ({ query, id }) => {
        const result = await workShiftRepository.findOne(id);
        if (!result) throw new NotFoundException("Ca làm việc không tồn tại");
        const { page, limit, offset } = parsePagination(query);
        const [data, total] = await Promise.all([
            workShiftRepository.getUserWorkShift({ id, limit, offset }),
            workShiftRepository.countUserWorkShift(id),
        ]);
        return formatPaginated(data, total, page, limit);
    },

    addUserWorkShift: async ({ id, data }) => {
        const result = await workShiftRepository.findOne(id);
        if (!result) throw new NotFoundException("Ca làm việc không tồn tại");
        const resData = await workShiftRepository.addUserWorkShift({
            id,
            data,
        });
        if (!resData) {
            throw new AppError("Nhân viên đã được phân ca trong ngày này", 409);
        }
        return true;
    },

    deleteUserWorkShift: async ({ id, userId, workDate }) => {
        const result = await workShiftRepository.findOne(id);
        if (!result) throw new NotFoundException("Ca làm việc không tồn tại");
        const resData = await workShiftRepository.deleteUserWorkShift({
            id,
            userId,
            workDate,
        });
        if (!resData) {
            throw new NotFoundException("Không tìm thấy nhân viên trong ca");
        }
        return true;
    },
};

export default workShiftService;
