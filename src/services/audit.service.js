import { NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import auditRepository from "../repository/audit.repository.js";

const auditService = {
    findAll: async (filters) => {
        const { page, limit, offset } = parsePagination(filters);
        const { rows, total } = await auditRepository.findAll(
            filters,
            limit,
            offset,
        );
        return formatPaginated(
            rows.map((r) => ({ ...r, id: String(r.id) })),
            total,
            page,
            limit,
        );
    },

    findById: async (id) => {
        const log = await auditRepository.findById(id);
        if (!log) throw new NotFoundException("Không tìm thấy log");
        return { ...log, id: String(log.id) };
    },
};

export default auditService;
