import assetRepository from "../repository/asset.repository.js";
import { NotFoundException, AppError } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import { withTransaction } from "../prisma/withTransaction.js";
import { recordAudit } from "../common/helpers/audit.helper.js";
import userRepository from "../repository/user.repository.js";
import { createNotifications } from "../common/helpers/notification.helper.js";

const toDate = (v) => (v ? new Date(v) : undefined);

// chuyển thành kiểu date cho
const splitPayload = ({
    details,
    installedDate,
    warrantyExpiry,
    ...assetFields
}) => {
    const assetData = { ...assetFields };
    if (installedDate) assetData.installedDate = toDate(installedDate);
    if (warrantyExpiry) assetData.warrantyExpiry = toDate(warrantyExpiry);
    let detailData = null;
    if (details) {
        detailData = { ...details };
        if (details.purchaseDate)
            detailData.purchaseDate = toDate(details.purchaseDate);
    }
    return { assetData, detailData };
};

// asset không được là cha của chính nó
const assertNoParentCycle = async (assetId, parentAssetId) => {
    let parent = Number(parentAssetId);
    if (parent === Number(assetId)) {
        throw new AppError("Thiết bị không được làm cha của chính nó");
    }
    const parentAfterQuery = await assetRepository.findById(parent);
    if (!parentAfterQuery)
        throw new NotFoundException(`Thiết bị cha #${parent} không tồn tại`);
};

const mustFindAsset = async (id) => {
    const asset = await assetRepository.findById(id);
    if (!asset) throw new NotFoundException("Không tìm thấy thiết bị");
    return asset;
};

const assetService = {
    getAll: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const { rows, total } = await assetRepository.findAll({
            name: query.name,
            assetCode: query.assetCode,
            status: query.status,
            locationId: query.locationId,
            requiredSpecialtyId: query.requiredSpecialtyId,
            priority: query.priority,
            limit,
            offset,
        });
        return formatPaginated(rows, total, page, limit);
    },

    getAssetCode: async (assetCode) => {
        const asset = await assetRepository.findByCode(assetCode);
        if (!asset) throw new NotFoundException("Không tìm thấy thiết bị");
        return asset;
    },

    getAssetDetail: async (id) => mustFindAsset(id),

    createAsset: async (payload, actor, ip) => {
        const { assetData, detailData } = splitPayload(payload);
        if (assetData.parentAssetId) {
            const parent = await assetRepository.findById(
                assetData.parentAssetId,
            );
            if (!parent)
                throw new NotFoundException("Thiết bị cha không tồn tại");
        }
        // Sinh mã khi không có
        if (!assetData.assetCode) {
            assetData.assetCode = `AST-${Date.now().toString(36).toUpperCase()}`;
        }
        const created = await withTransaction(async (tx) => {
            const asset = await assetRepository.createWithDetails(
                assetData,
                detailData,
                tx,
            );
            await recordAudit(
                {
                    userId: actor?.id ?? null,
                    action: "CREATE_ASSET",
                    entityType: "ASSET",
                    entityId: asset.assetCode,
                    newValue: assetData,
                    ipAddress: ip,
                },
                tx,
            );
            return asset;
        });
        return await assetRepository.findById(created.id);
    },

    updateAsset: async (id, payload, actor, ip) => {
        const existing = await mustFindAsset(id);
        const { assetData, detailData } = splitPayload(payload);
        if (assetData.parentAssetId)
            await assertNoParentCycle(id, assetData.parentAssetId);
        if (
            existing.status === "RETIRED" &&
            assetData.status &&
            assetData.status !== "RETIRED"
        ) {
            throw new AppError(
                "Thiết bị đã ngừng sử dụng, không thể kích hoạt lại",
                400,
            );
        }
        if (Object.keys(assetData).length === 0 && !detailData) {
            throw new AppError("Không có dữ liệu nào để cập nhật", 400);
        }
        const becameBroken =
            assetData.status === "BROKEN" && existing.status !== "BROKEN";
        await withTransaction(async (tx) => {
            await assetRepository.updateAsset(id, assetData, detailData, tx);
            if (assetData.status === "BROKEN" && existing.status !== "BROKEN") {
                await recordAudit(
                    {
                        userId: actor?.id ?? null,
                        action: becameBroken ? "ASSET_BROKEN" : "UPDATE_ASSET",
                        entityType: "ASSET",
                        entityId: existing.assetCode,
                        oldValue: {
                            status: existing.status,
                            priority: existing.priority,
                            locationId: existing.locationId,
                        },
                        newValue: assetData,
                        ipAddress: ip,
                    },
                    tx,
                );
                if (becameBroken) {
                    const managerIds = await userRepository.findManagerIds();
                    await createNotifications(
                        managerIds,
                        {
                            title: "Thiết bị gặp sự cố",
                            body: `Thiết bị ${existing.assetCode} đã chuyển sang trạng thái hỏng (BROKEN)`,
                            type: "ASSET_BROKEN",
                            refType: "ASSET",
                            refId: Number(id),
                        },
                        tx,
                    );
                }
            }
        });
        return await assetRepository.findById(id);
    },

    getThresholds: async (id) => {
        await mustFindAsset(id);
        return await assetRepository.getThresholds(id);
    },

    createThreshold: async (id, threshold, actor) => {
        const existing = await mustFindAsset(id);
        await withTransaction(async (tx) => {
            await assetRepository.createThreshold(id, [threshold], tx);
            await recordAudit(
                {
                    userId: actor.id,
                    action: "CREATE_THRESHOLD",
                    entityType: "ASSET_THRESHOLD",
                    entityId: existing.assetCode,
                    newValue: threshold,
                },
                tx,
            );
        });
        return await assetRepository.getThresholds(id);
    },

    setThresholds: async (id, thresholds, actor) => {
        const existing = await mustFindAsset(id);
        await withTransaction(async (tx) => {
            await assetRepository.replaceThresholds(id, thresholds, tx);
            await recordAudit(
                {
                    userId: actor.id,
                    action: "SET_THRESHOLDS",
                    entityType: "ASSET_THRESHOLD",
                    entityId: existing.assetCode,
                    newValue: thresholds,
                },
                tx,
            );
        });
        return await assetRepository.getThresholds(id);
    },

    updateThresholds: async (id, thresholdId, data, actor) => {
        const existing = await mustFindAsset(id);
        const threshold = await assetRepository.findThreshold(id, thresholdId);
        if (!threshold)
            throw new NotFoundException(
                "Không tìm thấy ngưỡng cảnh báo của thiết bị này",
            );

        const warning = data.warningLimit ?? threshold.warningLimit;
        const danger = data.dangerLimit ?? threshold.dangerLimit;
        if (!(Number(warning) < Number(danger)))
            throw new AppError("warningLimit phải nhỏ hơn dangerLimit", 400);

        await withTransaction(async (tx) => {
            await assetRepository.updateThresholds(thresholdId, data, tx);
            await recordAudit(
                {
                    userId: actor.id,
                    action: "UPDATE_THRESHOLD",
                    entityType: "ASSET_THRESHOLD",
                    entityId: existing.assetCode,
                    oldValue: threshold,
                    newValue: data,
                },
                tx,
            );
        });
        return await assetRepository.getThresholds(id);
    },

    deleteThresholds: async (id, thresholdId, actor) => {
        const existing = await mustFindAsset(id);
        const threshold = await assetRepository.findThreshold(id, thresholdId);
        if (!threshold)
            throw new NotFoundException(
                "Không tìm thấy ngưỡng cảnh báo của thiết bị này",
            );
        if (await assetRepository.hasAlerts(thresholdId)) {
            throw new AppError(
                "Không thể xóa ngưỡng đã phát sinh cảnh báo",
                409,
            );
        }
        await withTransaction(async (tx) => {
            await assetRepository.deleteThreshold(id, thresholdId, tx);
            await recordAudit(
                {
                    userId: actor.id,
                    action: "DELETE_THRESHOLD",
                    entityType: "ASSET_THRESHOLD",
                    entityId: existing.assetCode,
                    oldValue: threshold,
                },
                tx,
            );
        });
        return true;
    },

    getBom: async ({ id, query }) => {
        const { page, limit, offset } = parsePagination(query);
        await mustFindAsset(id);
        const { rows, total } = await assetRepository.getBom({
            assetId: id,
            limit,
            offset,
        });
        return formatPaginated(rows, total, page, limit);
    },

    setBom: async ({ id, items, query, actor, ip }) => {
        const { page, limit, offset } = parsePagination(query);
        const existing = await mustFindAsset(id);

        const ids = items.map((i) => i.partId);
        if (new Set(ids).size !== ids.length) {
            //set lưu không trùng lặp
            throw new AppError("Có vật tư bị khai báo trùng trong BOM", 400);
        }
        await withTransaction(async (tx) => {
            await assetRepository.replaceBom(id, items, tx);
            await recordAudit(
                {
                    userId: actor.id,
                    action: "UPDATE_BOM",
                    entityType: "ASSET",
                    entityId: existing.assetCode,
                    newValue: items,
                    ipAddress: ip,
                },
                tx,
            );
        });
        const { rows, total } = await assetRepository.getBom({
            assetId: id,
            limit,
            offset,
        });
        return formatPaginated(rows, total, page, limit);
    },
};

export default assetService;
