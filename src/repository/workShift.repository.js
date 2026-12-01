import { db } from "../prisma/db.ts";

const workShiftRepository = {
    findOne: async (id) => {
        return await db.orm.public.WorkShifts.whereUnique({
            id: Number(id),
        }).first();
    },
    count: async () => {
        const r = await db.orm.public.WorkShifts.aggregate((a) => ({
            total: a.count(),
        }));
        return Number(r.total);
    },
    getAll: async ({ limit, offset }) => {
        return await db.orm.public.WorkShifts.limit(limit).offset(offset).all();
    },
    createWorkShift: async (data) => {
        return await db.orm.public.WorkShifts.create(data);
    },
    updateWorkShift: async ({ data, id }) => {
        return await db.orm.public.WorkShifts.whereUnique({
            id: Number(id),
        }).update(data);
    },

    deleteWorkShift: async (id) => {
        const workShifts = await db.orm.public.UserShifts.where({
            shiftId: Number(id),
        }).first();
        if (workShifts) {
            return false;
        }
        return db.orm.public.WorkShifts.whereUnique({
            id: Number(id),
        }).delete();
    },

    countUserWorkShift: async (id) => {
        const r = await db.orm.public.UserShifts.where({
            shiftId: Number(id),
        }).aggregate((a) => ({ total: a.count() }));
        return Number(r.total);
    },

    getUserWorkShift: async ({ id, limit, offset }) => {
        const rows = await db.orm.public.UserShifts.where({
            shiftId: Number(id),
        })
            .include("user")
            .orderBy((u) => u.workDate.desc())
            .limit(limit)
            .offset(offset)
            .all();
        return (rows || []).map((r) => ({
            userShiftId: r.id,
            workDate: r.workDate,
            id: r.user?.id,
            employeeCode: r.user?.employeeCode,
            fullName: r.user?.fullName,
            role: r.user?.role,
            isActive: r.user?.isActive,
        }));
    },

    addUserWorkShift: async ({ id, data }) => {
        const workDate = new Date(data.workDate);
        const check = await db.orm.public.UserShifts.where({
            userId: Number(data.userId),
            workDate,
        }).first();
        if (check) {
            return false;
        }
        return await db.orm.public.UserShifts.create({
            userId: Number(data.userId),
            shiftId: Number(id),
            workDate,
        });
    },

    deleteUserWorkShift: async ({ id, userId, workDate }) => {
        const where = { shiftId: Number(id), userId: Number(userId) };
        if (workDate) where.workDate = new Date(workDate);
        const existing = await db.orm.public.UserShifts.where(where).first();
        if (!existing) return false;
        await db.orm.public.UserShifts.where(where).deleteAll();
        return true;
    },
};
export default workShiftRepository;
