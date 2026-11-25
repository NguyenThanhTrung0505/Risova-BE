import { AppError } from "../common/helpers/error.helper.js";
import { parsePagination } from "../common/helpers/pagination.helper.js";
import auditRepository from "../repository/audit.repository.js";

const auditService = {
    findAll: async (filters) => {
        const { from, to } = filters;
        const { page, limit, offset } = parsePagination(filters);
        let logs = await auditRepository.findAll(filters, limit, offset);
        if (from) {
            logs = logs.filter((log) => new Date(log.createdAt) >= from);
        }
        if (to) {
            logs = logs.filter((log) => new Date(log.createdAt) <= to);
        }
        logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        return formatPaginated(logs, logs.length, page, limit);
    },

    findById: async (id) => {
        const log = await auditRepository.findById(id);
        if (!log) throw new AppError("Không tìm thấy log");
        return {
            ...log,
            id: String(log.id),
        };
    },
};

export default auditService;
