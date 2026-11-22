import { db } from "../prisma/db.ts";

const workShiftRepository = {
    findOne: async (id) => {
        return await db.orm.public.WorkShifts.whereUnique({
            id: Number(id),
        }).first();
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
        const workShifts = await db.orm.public.WorkShifts.where({
            specialtyId: Number(id),
        }).first();
        if (workShifts) {
            return false;
        }
        return db.orm.public.WorkShifts.whereUnique({
            id: Number(id),
        }).delete();
    },

    getUserWorkShift: async ({ id, limit, offset }) => {
        const Users = await db.orm.public.WorkShifts.where({ id: Number(id) })
            .include("userShifts", (p) => p.include("user"))
            .limit(limit)
            .offset(offset)
            .all();
        return (
            workShift?.userShifts?.map((item) => {
                return item;
            }) || []
        );
    },

    addUserWorkShift: async ({ id, data }) => {
        const check = await db.orm.public.UserShifts.where({
            userId: data.userId,
            shiftId: id,
            workDate: data.workDate,
        }).first();
        if (check) {
            return false;
        }
        return await db.orm.public.UserShifts.create({
            userId: data.userId,
            shiftId: id,
            workDate: data.workDate,
        });
    },

    deleteUserWorkShift: async ({ id, userId }) => {
        const userShifts = await db.orm.public.UserShifts.where({
            userId: Number(userId),
        }).first();
        if (!userShifts) {
            return false;
        }
        return db.orm.public.UserShifts.where({
            shiftId: Number(id),
            userId: Number(userId),
        }).delete();
    },
};
export default workShiftRepository;
