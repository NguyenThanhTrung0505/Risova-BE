import { db } from "../prisma/db.ts";

const telemetryRepository = {
    createLog: async (data, tx = db) => {
        return await tx.orm.public.TelemetryLogs.create(data);
    },
    findThreshold: async (assetId, metricType, tx = db) => {
        return await tx.orm.public.AssetThresholds.where({
            assetId: Number(assetId),
            metricType,
        }).first();
    },
    // upsertThreshold: async ({
    //     assetId,
    //     metricType,
    //     unit,
    //     warningLimit,
    //     dangerLimit,
    // }) => {
    //     const existing = await db.orm.public.AssetThresholds.where({
    //         assetId: Number(assetId),
    //         metricType,
    //     }).first();
    //     if (existing) {
    //         await db.orm.public.AssetThresholds.where({
    //             id: existing.id,
    //         }).update({
    //             unit,
    //             warningLimit,
    //             dangerLimit,
    //         });
    //         return await db.orm.public.AssetThresholds.where({
    //             id: existing.id,
    //         }).first();
    //     }
    //     return await db.orm.public.AssetThresholds.create({
    //         assetId: Number(assetId),
    //         metricType,
    //         unit,
    //         warningLimit,
    //         dangerLimit,
    //     });
    // },

    findLogsByAsset: async (assetId, metricType, limit) => {
        const filter = { assetId: Number(assetId) };
        if (metricType) filter.metricType = metricType;
        return await db.orm.public.TelemetryLogs.where(filter)
            .orderBy((l) => l.recordedAt.desc())
            .limit(limit)
            .all();
    },
    // Cảnh báo chưa giải quyết (RESOLVED) của cặp (assetId, thresholdId)
    findActiveAlert: async (assetId, thresholdId, tx = db) => {
        const list = await tx.orm.public.Alerts.where({
            assetId: Number(assetId),
            thresholdId: Number(thresholdId),
        }).all();
        return list.find((a) => a.status !== "RESOLVED") || null;
    },
    createAlert: async (data, tx = db) => {
        return await tx.orm.public.Alerts.create(data);
    },
    updateAlert: async (id, data, tx = db) => {
        return await tx.orm.public.Alerts.where({ id: BigInt(id) }).update(
            data,
        );
    },
    findAlertById: async (id) => {
        return await db.orm.public.Alerts.where({ id: BigInt(id) }).first();
    },
    findAllAlerts: async ({ status, level, assetId, limit, offset }) => {
        const filter = {};
        if (status) filter.status = status;
        if (level) filter.level = level;
        if (assetId) filter.assetId = Number(assetId);
        const query = db.orm.public.Alerts.where(filter);
        const totalRows = await query.aggregate((a) => ({ total: a.count() }));
        const alerts = await query
            .orderBy((a) => a.id.desc())
            .offset(offset)
            .limit(limit)
            .all();

        const assetIds = [...new Set(alerts.map((a) => a.assetId))];
        const thresholdIds = [...new Set(alerts.map((a) => a.thresholdId))];
        const [assets, thresholds] = await Promise.all([
            assetIds.length
                ? db.orm.public.Assets.where((a) => a.id.in(assetIds))
                      .select("id", "assetCode", "name")
                      .all()
                : [],
            thresholdIds.length
                ? db.orm.public.AssetThresholds.where((t) =>
                      t.id.in(thresholdIds),
                  ).all()
                : [],
        ]);
        const assetMap = new Map(assets.map((a) => [a.id, a]));
        const thMap = new Map(thresholds.map((t) => [t.id, t]));
        const rows = alerts.map((al) => ({
            ...al,
            id: Number(al.id),
            assetCode: assetMap.get(al.assetId)?.assetCode,
            assetName: assetMap.get(al.assetId)?.name,
            metricType: thMap.get(al.thresholdId)?.metricType,
            unit: thMap.get(al.thresholdId)?.unit,
            warningLimit: thMap.get(al.thresholdId)?.warningLimit,
            dangerLimit: thMap.get(al.thresholdId)?.dangerLimit,
        }));
        return { rows, total: totalRows.total };
    },
};
export default telemetryRepository;
