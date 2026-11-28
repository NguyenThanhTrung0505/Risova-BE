import { db } from "../prisma/db.ts";

const scheduleRepository = {
    findAll: async () => {
        const schedules = await db.orm.public.MaintenanceSchedules.where({
            isActive: true,
        }).all();
        const assetIds = [...new Set(schedules.map((x) => x.assetId))];
        const specIds = [
            ...new Set(schedules.map((x) => x.assignedSpecialtyId)),
        ];
        const [assets, specialties] = await Promise.all([
            assetIds.length
                ? db.orm.public.Assets.where((a) => a.id.in(assetIds)).all()
                : [],
            specIds.length
                ? db.orm.public.Specialties.where((x) => x.id.in(specIds)).all()
                : [],
        ]);
        const assetMap = new Map(assets.map((a) => [a.id, a]));
        const specMap = new Map(specialties.map((x) => [x.id, x]));
        return schedules.map((x) => ({
            ...x,
            assetCode: assetMap.get(x.assetId)?.assetCode,
            assetName: assetMap.get(x.assetId)?.name,
            assetStatus: assetMap.get(x.assetId)?.status,
            currentAssetMeter: assetMap.get(x.assetId)?.currentMeter,
            specialtyName: specMap.get(x.assignedSpecialtyId)?.name,
        }));
    },

    findScheduleIdsWithOpenWorkOrders: async () => {
        const rows = await db.orm.public.WorkOrders.where((w) =>
            w.status.notIn(["COMPLETED", "CLOSED", "CANCELLED"]),
        )
            .select("scheduleId")
            .all();
        return new Set(rows.map((r) => r.scheduleId).filter((v) => v != null));
    },

    findById: async (id, tx = db) => {
        return await tx.orm.public.MaintenanceSchedules.where({
            id: Number(id),
        }).first();
    },

    getScheduleParts: async (scheduleId) => {
        return await db.orm.public.ScheduleParts.where({
            scheduleId: Number(scheduleId),
        }).all();
    },

    create: async (data, parts = [], tx = db) => {
        const created = await tx.orm.public.MaintenanceSchedules.create(data);
        for (const p of parts) {
            await tx.orm.public.ScheduleParts.create({
                scheduleId: created.id,
                partId: p.partId,
                quantity: p.quantity,
            });
        }
        return created;
    },

    update: async (id, data, tx = db) => {
        return await tx.orm.public.MaintenanceSchedules.where({
            id: Number(id),
        }).update(data);
    },

    hasOpenWorkOrderForSchedule: async (scheduleId) => {
        const wos = await db.orm.public.WorkOrders.where({
            scheduleId: Number(scheduleId),
        }).all();
        return wos.some(
            (w) => !["COMPLETED", "CLOSED", "CANCELLED"].includes(w.status),
        );
    },
};

export default scheduleRepository;
