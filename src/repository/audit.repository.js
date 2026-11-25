import { db } from "../prisma/db.ts";

const auditRepository = {
    findById: async (id) => {
        return await db.orm.public.AuditLogs.where({ id: BigInt(id) }).first();
    },

    findAll: async (filters = {}, limit, offset) => {
        const where = {};
        if (filters.userId) where.userId = filters.userId;
        if (filters.action) where.action = filters.action;
        if (filters.entityType) where.entityType = filters.entityType;
        if (filters.entityId) where.entityId = String(filters.entityId);

        return await db.orm.public.AuditLogs.where(where)
            .limit(limit)
            .offset(offset)
            .all();
    },
};

export default auditRepository;
