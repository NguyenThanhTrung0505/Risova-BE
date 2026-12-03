import { db } from "../prisma/db.ts";

const buildQuery = (userId, filters = {}) => {
    let query = db.orm.public.Notifications.where({ userId: Number(userId) });
    if (filters.type) query = query.where({ type: filters.type });
    if (filters.isRead !== undefined)
        query = query.where({ isRead: filters.isRead });
    if (filters.from)
        query = query.where((n) => n.createdAt.gte(new Date(filters.from)));
    if (filters.to)
        query = query.where((n) => n.createdAt.lte(new Date(filters.to)));
    return query;
};

const notificationRepository = {
    create: async (data, tx = db) => {
        return await tx.orm.public.Notifications.create({
            userId: data.userId,
            title: data.title,
            body: data.body ?? null,
            _type: data.type,
            refType: data.refType ?? null,
            refId: data.refId ?? null,
            isRead: false,
            readAt: null,
        });
    },

    findById: async (id, userId) => {
        return await db.orm.public.Notifications.where({
            id: BigInt(id),
            userId: Number(userId),
        }).first();
    },

    findAll: async (userId, filters = {}, limit, offset) => {
        const query = buildQuery(userId, filters);
        const totalRows = await query.aggregate((a) => ({ total: a.count() }));
        const rows = await query
            .orderBy((n) => n.id.desc())
            .limit(limit)
            .offset(offset)
            .all();
        return { rows, total: totalRows.total };
    },

    countUnread: async (userId) => {
        const r = await db.orm.public.Notifications.where({
            userId: Number(userId),
            isRead: false,
        }).aggregate((a) => ({ total: a.count() }));
        return Number(r.total);
    },

    markRead: async (id, userId) => {
        return await db.orm.public.Notifications.where({
            id: BigInt(id),
            userId: Number(userId),
        }).update({ isRead: true, readAt: new Date() });
    },

    markAllRead: async (userId) => {
        return await db.orm.public.Notifications.where({
            userId: Number(userId),
            isRead: false,
        }).update({ isRead: true, readAt: new Date() });
    },

    delete: async (id, userId) => {
        return await db.orm.public.Notifications.where({
            id: BigInt(id),
            userId: Number(userId),
        }).delete();
    },
};

export default notificationRepository;
