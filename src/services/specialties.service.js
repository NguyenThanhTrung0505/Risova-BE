import { AppError, NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import specialtiesRepository from "../repository/specialties.repository.js";

const specialtiesService = {
    getAll: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const data = await specialtiesRepository.getAll({
            limit,
            offset,
        });
        if (!data) {
            throw new AppError("Lỗi hệ thống");
        }
        return formatPaginated(data, data.length, page, limit);
    },
    createSpecialties: async (data) => {
        const specialties = await specialtiesRepository.createSpecialties(data);
        const result = await specialtiesRepository.findOne(specialties.id);
        if (!result) {
            throw new AppError("Lỗi hệ thống");
        }
        return result;
    },
    updateSpecialties: async ({ data, id }) => {
        const result = await specialtiesRepository.findOne(id);
        if (!result) throw new NotFoundException("Chuyên môn không tồn tại");
        const resData = await specialtiesRepository.updateSpecialties({
            data,
            id,
        });
        if (!resData) {
            throw new AppError("Lỗi hệ thống");
        }
        return resData;
    },
    deleteSpecialties: async (id) => {
        const result = await specialtiesRepository.findOne(id);
        if (!result) throw new NotFoundException("Chuyên môn không tồn tại");
        const resData = await specialtiesRepository.deleteSpecialties(id);
        if (!resData) {
            throw new AppError("Chuyên môn đang được sử dụng không thể xóa");
        }
        return true;
    },
};

export default specialtiesService;
