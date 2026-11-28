import failureCodeRepository from "../repository/failureCode.repository.js";
import { AppError, NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";

const failureCodeService = {
    getAll: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const [all, total] = await Promise.all([
            failureCodeRepository.findAll({ limit, offset }),
            failureCodeRepository.count(),
        ]);
        return formatPaginated(all ?? [], total, page, limit);
    },

    create: async (data) => {
        if (data.code) {
            const code = await failureCodeRepository.findByCode(data.code);
            if (code) throw new AppError(`Mã ${data.code} đã tồn tại`, 409);
        }
        return await failureCodeRepository.create(data);
    },

    update: async (id, data) => {
        const existing = await failureCodeRepository.findById(id);
        if (!existing) throw new NotFoundException("Không tìm mã hỏng");
        if (data.code && data.code !== existing.code) {
            const dup = await failureCodeRepository.findByCode(data.code);
            if (dup) throw new AppError(`Mã ${data.code} đã tồn tại`, 409);
        }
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
