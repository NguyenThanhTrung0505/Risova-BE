import { db } from "../prisma/db.ts";

const inventoryRepository = {
    findAllParts: async () => {
        return await db.orm.public.SpareParts.where({ isActive: true }).all();
    },
    findPartById: async (id, tx = db) => {
        return await tx.orm.public.SpareParts.where({ id: Number(id) }).first();
    },
    createPart: async (data, tx = db) => {
        return await tx.orm.public.SpareParts.create(data);
    },
    updatePart: async (id, data, tx = db) => {
        return await tx.orm.public.SpareParts.where({ id: Number(id) }).update(
            data,
        );
    },
    createTransaction: async (data, tx = db) => {
        return await tx.orm.public.InventoryTransactions.create(data);
    },
    findTransactions: async ({
        partId,
        workOrderId,
        transactionType,
        from,
        to,
        limit,
        offset,
    }) => {
        const conditions = {};
        if (partId) conditions.partId = Number(partId);
        if (workOrderId) conditions.workOrderId = Number(workOrderId);
        if (transactionType) conditions.transactionType = transactionType;
        let query = db.orm.public.InventoryTransactions;
        if (Object.keys(conditions).length) query = query.where(conditions);
        if (from) query = query.where((t) => t.createdAt.gte(new Date(from)));
        if (to) query = query.where((t) => t.createdAt.lt(new Date(to)));

        const totalRows = await query.aggregate((a) => ({ total: a.count() }));
        const txns = await query
            .orderBy((t) => t.id.desc())
            .offset(offset)
            .limit(limit)
            .all();

        const partIds = [...new Set(txns.map((t) => t.partId))]; //lấy k trùng lặp
        const userIds = [...new Set(txns.map((t) => t.performedBy))];
        const [parts, users] = await Promise.all([
            partIds.length
                ? db.orm.public.SpareParts.where((p) => p.id.in(partIds))
                      .select("id", "partCode", "name", "unit")
                      .all()
                : [],
            userIds.length
                ? db.orm.public.Users.where((u) => u.id.in(userIds))
                      .select("id", "fullName")
                      .all()
                : [],
        ]);
        const partMap = new Map(parts.map((p) => [p.id, p]));
        const userMap = new Map(users.map((u) => [u.id, u]));
        const rows = txns.map((t) => ({
            ...t,
            partCode: partMap.get(t.partId)?.partCode,
            partName: partMap.get(t.partId)?.name,
            unit: partMap.get(t.partId)?.unit,
            performerName: userMap.get(t.performedBy)?.fullName,
        }));
        return { rows, total: totalRows.total };
    },
    findWoPartById: async (id, tx = db) => {
        return await tx.orm.public.WorkOrderParts.where({
            id: Number(id),
        }).first();
    },
    updateWoPart: async (id, data, tx = db) => {
        return await tx.orm.public.WorkOrderParts.where({
            id: Number(id),
        }).update(data);
    },
    findWorkOrderById: async (id, tx = db) => {
        return await tx.orm.public.WorkOrders.where({ id: Number(id) })
            .select("id", "status", "assignedTo")
            .first();
    },
};

export default inventoryRepository;
