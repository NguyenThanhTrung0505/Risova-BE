import { db } from "../prisma/db.ts";

const notificationRepository = {
    create: async (data, tx = db) => {
        return await tx.orm.public.Notifications.create({
            userId: data.userId,
            title: data.title,
            body: data.body ?? null,
            type: data.type,
            refType: data.refType ?? null,
            refId: data.refId ?? null,
            isRead: false,
            readAt: null,
        });
    },

    findById: async (id, userId) => {
        return await db.orm.public.Notifications.where({
            id: BigInt(id),
            userId,
        }).first();
    },

    findAll: async (userId, filters = {}, limit, offset) => {
        const where = { userId };
        if (filters.type) where.type = filters.type;
        if (filters.isRead !== undefined) where.isRead = filters.isRead;
        return await db.orm.public.Notifications.where(where)
            .limit(limit)
            .offset(offset)
            .all();
    },

    countUnread: async (userId) => {
        const notifications = await db.orm.public.Notifications.where({
            userId,
            isRead: false,
        }).all();
        return notifications.length;
    },

    markRead: async (id, userId) => {
        return await db.orm.public.Notifications.where({
            id: BigInt(id),
            userId,
        }).update({
            isRead: true,
            readAt: new Date(),
        });
    },

    markAllRead: async (userId) => {
        return await db.orm.public.Notifications.where({
            userId,
            isRead: false,
        }).update({
            isRead: true,
            readAt: new Date(),
        });
    },

    delete: async (id, userId) => {
        return await db.orm.public.Notifications.where({
            id: BigInt(id),
            userId,
        }).delete();
    },
};

export default notificationRepository;
