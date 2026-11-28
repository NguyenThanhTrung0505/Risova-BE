import { db } from "../prisma/db.ts";

const specialtiesRepository = {
    findOne: async (id) => {
        return await db.orm.public.Specialties.whereUnique({
            id: Number(id),
        }).first();
    },
    count: async () => {
        const r = await db.orm.public.Specialties.aggregate((a) => ({
            total: a.count(),
        }));
        return Number(r.total);
    },
    getAll: async ({ limit, offset }) => {
        return await db.orm.public.Specialties.limit(limit)
            .offset(offset)
            .all();
    },
    createSpecialties: async (data) => {
        return await db.orm.public.Specialties.create(data);
    },
    updateSpecialties: async ({ data, id }) => {
        return await db.orm.public.Specialties.whereUnique({
            id: Number(id),
        }).update(data);
    },
    deleteSpecialties: async (id) => {
        const userSpecialties = await db.orm.public.UserSpecialties.where({
            specialtyId: Number(id),
        }).first();
        const assetSpecialties = await db.orm.public.Assets.where({
            requiredSpecialtyId: Number(id),
        }).first();
        const maintenanceScheduleSpecialties =
            await db.orm.public.MaintenanceSchedules.where({
                assignedSpecialtyId: Number(id),
            }).first();
        if (
            userSpecialties ||
            assetSpecialties ||
            maintenanceScheduleSpecialties
        ) {
            return false;
        }
        return db.orm.public.Specialties.whereUnique({
            id: Number(id),
        }).delete();
    },
};
export default specialtiesRepository;
