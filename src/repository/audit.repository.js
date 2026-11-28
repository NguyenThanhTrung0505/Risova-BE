import { db } from "../prisma/db.ts";

const buildQuery = (filters = {}) => {
    let query = db.orm.public.AuditLogs;
    const where = {};
    if (filters.userId) where.userId = Number(filters.userId);
    if (filters.action) where.action = filters.action;
    if (filters.entityType) where.entityType = filters.entityType;
    if (filters.entityId) where.entityId = String(filters.entityId);
    if (Object.keys(where).length) query = query.where(where);

    if (filters.from)
        query = query.where((a) => a.createdAt.gte(new Date(filters.from)));
    if (filters.to)
        query = query.where((a) => a.createdAt.lte(new Date(filters.to)));
    return query;
};

const auditRepository = {
    findById: async (id) => {
        return await db.orm.public.AuditLogs.where({ id: BigInt(id) }).first();
    },
    findAll: async (filters = {}, limit, offset) => {
        const query = buildQuery(filters);
        const totalRows = await query.aggregate((a) => ({ total: a.count() }));
        const rows = await query
            .orderBy((a) => a.id.desc())
            .limit(limit)
            .offset(offset)
            .all();
        return { rows, total: totalRows.total };
    },
};
export default auditRepository;
