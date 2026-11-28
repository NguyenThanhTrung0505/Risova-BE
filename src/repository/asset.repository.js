import { AppError } from "../common/helpers/error.helper.js";
import { db } from "../prisma/db.ts";

const buildListQuery = ({
    name,
    assetCode,
    status,
    locationId,
    requiredSpecialtyId,
    priority,
}) => {
    let query = db.orm.public.Assets;
    if (name != null) query = query.where((a) => a.name.ilike(`%${name}%`));
    if (assetCode != null)
        query = query.where((a) => a.assetCode.ilike(`%${assetCode}%`));
    if (status != null) query = query.where({ status });
    if (locationId != null)
        query = query.where({ locationId: Number(locationId) });
    if (requiredSpecialtyId != null)
        query = query.where({
            requiredSpecialtyId: Number(requiredSpecialtyId),
        });
    if (priority != null) query = query.where({ priority });
    return query;
};

const splitModel = (detail) => {
    const d = { ...detail };
    if (d.model !== undefined) {
        d._model = d.model;
        delete d.model;
    }
    return d;
};

const assetRepository = {
    findAll: async (filters) => {
        const query = buildListQuery(filters);
        const totalRows = await query.aggregate((a) => ({ total: a.count() }));
        const rows = await query
            .orderBy((a) => a.id.desc())
            .limit(filters.limit)
            .offset(filters.offset)
            .all();
        return { rows, total: totalRows.total };
    },

    findByCode: async (assetCode, tx = db) => {
        if (assetCode == null) return null;
        const asset = await tx.orm.public.Assets.where({ assetCode })
            .include("assetDetails")
            .first();
        return asset ?? null;
    },

    findById: async (id, tx = db) => {
        if (id == null) return null;
        const asset = await tx.orm.public.Assets.where({ id: Number(id) })
            .include("assetDetails")
            .first();
        return asset ?? null;
    },

    createWithDetails: async (assetData, detailData, tx = db) => {
        const createdAsset = await tx.orm.public.Assets.create(assetData);
        if (detailData && Object.keys(detailData).length > 0) {
            await tx.orm.public.AssetDetails.create({
                ...splitModel(detailData),
                assetId: createdAsset.id,
            });
        }
        return createdAsset;
    },

    updateAsset: async (id, assetData, detailData, tx = db) => {
        const assetId = Number(id);
        if (Object.keys(assetData).length > 0) {
            await tx.orm.public.Assets.where({ id: assetId }).update(assetData);
        }
        if (detailData && Object.keys(detailData).length > 0) {
            const detail = splitModel(detailData);
            const existDetail = await tx.orm.public.AssetDetails.where({
                assetId,
            }).first();
            if (existDetail) {
                await tx.orm.public.AssetDetails.where({ assetId }).update(
                    detail,
                );
            } else {
                await tx.orm.public.AssetDetails.create({ ...detail, assetId });
            }
        }
    },

    getThresholds: async (id, tx = db) => {
        return await tx.orm.public.AssetThresholds.where({
            assetId: Number(id),
        }).all();
    },

    findThreshold: async (assetId, thresholdId, tx = db) => {
        return await tx.orm.public.AssetThresholds.where({
            id: Number(thresholdId),
            assetId: Number(assetId),
        }).first();
    },

    createThreshold: async (id, thresholds, tx = db) => {
        for (const item of thresholds) {
            await tx.orm.public.AssetThresholds.create({
                ...item,
                assetId: Number(id),
            });
        }
    },

    updateThresholds: async (thresholdId, data, tx = db) => {
        const patch = {};
        for (const k of ["metricType", "unit", "warningLimit", "dangerLimit"]) {
            if (data[k] !== undefined && data[k] !== null) patch[k] = data[k];
        }
        return await tx.orm.public.AssetThresholds.where({
            id: Number(thresholdId),
        }).update(patch);
    },

    hasAlerts: async (thresholdId, tx = db) => {
        const a = await tx.orm.public.Alerts.where({
            thresholdId: Number(thresholdId),
        }).first();
        return Boolean(a);
    },

    deleteThreshold: async (assetId, thresholdId, tx = db) => {
        return await tx.orm.public.AssetThresholds.where({
            id: Number(thresholdId),
            assetId: Number(assetId),
        }).delete();
    },

    replaceThresholds: async (id, thresholds, tx = db) => {
        const assetId = Number(id);
        const query = tx.orm.public.AssetThresholds;
        const existing = await query.where({ assetId }).all();
        const keep = new Set(thresholds.map((item) => item.metricType));
        // 1. Xóa ngưỡng không còn được gửi lên và chưa có cảnh báo
        for (const item of existing) {
            if (keep.has(item.metricType)) continue;
            const hasAlert = await tx.orm.public.Alerts.where({
                thresholdId: item.id,
            }).first();
            if (!hasAlert) await query.where({ id: item.id }).delete();
        }
        // 2. Cập nhật ngưỡng cũ hoặc thêm mới
        for (const item of thresholds) {
            const oldItem = existing.find(
                (old) => old.metricType === item.metricType,
            );
            if (oldItem) {
                await query.where({ id: oldItem.id }).update({
                    unit: item.unit,
                    warningLimit: item.warningLimit,
                    dangerLimit: item.dangerLimit,
                });
            } else {
                await query.create({ ...item, assetId });
            }
        }
    },

    getBom: async ({ assetId, limit, offset }) => {
        const query = db.orm.public.AssetBom.where({
            assetId: Number(assetId),
        });
        const totalRows = await query.aggregate((a) => ({ total: a.count() }));
        const rows = await query
            .select("id", "partId", "standardQuantity")
            .include("part", (p) =>
                p.select(
                    "partCode",
                    "name",
                    "unit",
                    "quantityInStock",
                    "reservedQuantity",
                ),
            )
            .limit(limit)
            .offset(offset)
            .orderBy((a) => a.partId.desc())
            .all();
        return { rows, total: totalRows.total };
    },

    replaceBom: async (assetId, items, tx = db) => {
        await tx.orm.public.AssetBom.where({
            assetId: Number(assetId),
        }).deleteAll();
        for (const it of items) {
            await tx.orm.public.AssetBom.create({
                assetId: Number(assetId),
                partId: it.partId,
                standardQuantity: it.standardQuantity ?? 1,
            });
        }
    },
};

export default assetRepository;
