import failureCodeRepository from "../repository/failureCode.repository.js";
import { AppError, NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";

const failureCodeService = {
    getAll: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const all = await failureCodeRepository.findAll({ limit, offset });
        if (!all) {
            throw new AppError("Lỗi hệ thống");
        }
        return formatPaginated(all, all.length, page, limit);
    },

    create: async (data) => {
        if (data.code) {
            const code = await failureCodeRepository.findByCode(data.code);
            if (code) throw new AppError(`Mã ${data.code} đã tồn tại`);
        }
        return await failureCodeRepository.create(data);
    },

    update: async (id, data) => {
        const existing = await failureCodeRepository.findById(id);
        if (!existing) throw new NotFoundException("Không tìm mã hỏng");
        await failureCodeRepository.update(id, data);
        return await failureCodeRepository.findById(id);
    },

    delete: async (id) => {
        const result = await failureCodeRepository.findById(id);
        if (!result) {
            throw new NotFoundException("Không tìm mã hỏng");
        }
        const checkFailureCode =
            await failureCodeRepository.checkFailureCode(id);
        if (checkFailureCode) {
            throw new AppError("Mã hỏng đang tồn tại trong lệnh việc");
        }
        await failureCodeRepository.delete(id);
        return true;
    },
};

export default failureCodeService;
