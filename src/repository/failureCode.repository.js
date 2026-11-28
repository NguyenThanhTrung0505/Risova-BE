import { db } from "../prisma/db.ts";

const failureCodeRepository = {
    count: async () => {
        const r = await db.orm.public.FailureCodes.aggregate((a) => ({
            total: a.count(),
        }));
        return Number(r.total);
    },
    findAll: async ({ limit, offset }) => {
        return await db.orm.public.FailureCodes.limit(limit)
            .offset(offset)
            .all();
    },

    findById: async (id) => {
        return await db.orm.public.FailureCodes.where({
            id: Number(id),
        }).first();
    },

    findByCode: async (code) => {
        return await db.orm.public.FailureCodes.where({ code: code }).first();
    },

    create: async (data) => {
        return await db.orm.public.FailureCodes.create(data);
    },

    update: async (id, data) => {
        return await db.orm.public.FailureCodes.where({
            id: Number(id),
        }).update(data);
    },

    checkFailureCode: async (id) => {
        const workOrderFailureCode = await db.orm.public.WorkOrders.where({
            failureCodeId: Number(id),
        }).first();
        if (workOrderFailureCode) {
            return workOrderFailureCode;
        }
        return false;
    },
    delete: async (id) => {
        return await db.orm.public.FailureCodes.where({
            id: Number(id),
        }).delete();
    },
};

export default failureCodeRepository;
