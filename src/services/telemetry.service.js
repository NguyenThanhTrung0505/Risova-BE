import telemetryRepository from "../repository/telemetry.repository.js";
import assetRepository from "../repository/asset.repository.js";
import workOrderService from "./workOrder.service.js";
import { AppError, NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import { recordAudit } from "../common/helpers/audit.helper.js";
import { withTransaction } from "../prisma/withTransaction.js";
import userRepository from "../repository/user.repository.js";
import workOrderRepository from "../repository/workOrder.repository.js";
import { createNotifications } from "../common/helpers/notification.helper.js";
import workShiftRepository from "../repository/workShift.repository.js";

const telemetryService = {
    ingestTelemetry: async (payloadRaw, currentUser) => {
        const value = Number(payloadRaw.value);
        if (!Number.isFinite(value))
            throw new AppError("Giá trị đo không hợp lệ", 400);
        const payload = { ...payloadRaw, value };
        const asset = await assetRepository.findById(payload.assetId);
        if (!asset) throw new NotFoundException("Thiết bị không tồn tại");
        if (asset.status === "RETIRED")
            throw new AppError(
                "Thiết bị đã ngừng sử dụng, không nhận dữ liệu cảm biến",
                400,
            );
        return await withTransaction(async (tx) => {
            const log = await telemetryRepository.createLog(
                {
                    assetId: payload.assetId,
                    metricType: payload.metricType,
                    unit: payload.unit,
                    value: payload.value,
                    source: payload.source || "IOT_SENSOR",
                    recordedBy: currentUser?.id ?? null,
                },
                tx,
            );
            if (
                //nếu lớn hơn giờ của máy hiện tại thì cập nhật nó
                payload.metricType === "RUN_HOURS" &&
                payload.value > Number(asset.currentMeter || 0)
            ) {
                await assetRepository.updateAsset(
                    asset.id,
                    { currentMeter: payload.value },
                    null,
                    tx,
                );
            }

            // lấy ngưỡng
            const threshold = await telemetryRepository.findThreshold(
                payload.assetId,
                payload.metricType,
                tx,
            );
            let triggeredAlert = null;
            let autoWorkOrder = null;

            // Giá trị đã về bình thường -> tự đóng cảnh báo đang mở
            if (threshold && payload.value < Number(threshold.warningLimit)) {
                const open = await telemetryRepository.findActiveAlert(
                    asset.id,
                    threshold.id,
                    tx,
                );
                if (open) {
                    await telemetryRepository.updateAlert(
                        open.id,
                        { status: "RESOLVED", resolvedAt: new Date() },
                        tx,
                    );
                }
            }

            if (threshold && payload.value >= threshold.warningLimit) {
                const level =
                    payload.value >= threshold.dangerLimit
                        ? "DANGER"
                        : "WARNING";
                const existingAlert = await telemetryRepository.findActiveAlert(
                    asset.id,
                    threshold.id,
                    tx,
                );
                // Tạo phiếu khẩn cấp khi vượt ngưỡng đỏ
                const createEmergencyWo = async () => {
                    // Đã có phiếu khẩn cấp còn sống cho máy này -> dùng lại, không sinh thêm
                    const active =
                        await workOrderRepository.findActiveEmergencyByAsset(
                            asset.id,
                            tx,
                        );
                    if (active) {
                        return await workOrderRepository.findByIdFull(
                            active.id,
                            tx,
                        );
                    }
                    return await workOrderService.createWorkOrder(
                        {
                            assetId: asset.id,
                            title: `[CẢNH BÁO ĐỎ] ${payload.metricType} vượt ngưỡng (${payload.value} ${payload.unit})`,
                            description: `Hệ thống IoT phát hiện chỉ số ${payload.metricType} đạt ${payload.value} ${payload.unit} (ngưỡng nguy hiểm: ${threshold.dangerLimit}).`,
                            woType: "EMERGENCY",
                            priority: "CRITICAL",
                            autoAssign: true,
                        },
                        currentUser,
                        { tx },
                    );
                };
                // chưa alert thì tạo
                if (!existingAlert) {
                    triggeredAlert = await telemetryRepository.createAlert(
                        {
                            assetId: asset.id,
                            thresholdId: threshold.id,
                            level,
                            status: "OPEN",
                            triggerValue: payload.value,
                        },
                        tx,
                    );
                    // ngưỡng nguy hiểm thì update nó và tạo phiếu khẩn cấp
                    if (level === "DANGER") {
                        autoWorkOrder = await createEmergencyWo();
                        await telemetryRepository.updateAlert(
                            triggeredAlert.id,
                            { workOrderId: autoWorkOrder.id },
                            tx,
                        );
                        triggeredAlert = {
                            ...triggeredAlert,
                            workOrderId: autoWorkOrder.id,
                        };
                    }
                    // Đã có cảnh báo Warning nhưng bây giờ thành Danger
                } else if (
                    existingAlert.level === "WARNING" &&
                    level === "DANGER"
                ) {
                    autoWorkOrder = await createEmergencyWo();
                    await telemetryRepository.updateAlert(
                        existingAlert.id,
                        {
                            level: "DANGER",
                            triggerValue: payload.value,
                            workOrderId: autoWorkOrder.id,
                        },
                        tx,
                    );
                    triggeredAlert = {
                        ...existingAlert,
                        level: "DANGER",
                        triggerValue: payload.value,
                        workOrderId: autoWorkOrder.id,
                    };
                }

                if (triggeredAlert) {
                    await recordAudit(
                        {
                            userId: currentUser?.id ?? null,
                            action:
                                level === "DANGER"
                                    ? "ALERT_DANGER"
                                    : "ALERT_WARNING",
                            entityType: "ASSET",
                            entityId: asset.assetCode,
                            newValue: {
                                metricType: payload.metricType,
                                value: payload.value,
                                workOrderId: autoWorkOrder?.id ?? null,
                            },
                        },
                        tx,
                    );
                    const managerIds = await userRepository.findManagerIds();
                    const techIds = await userRepository.findTechnicianIds();
                    const allIds = [...new Set([...managerIds, ...techIds])];
                    if (allIds.length > 0) {
                        await createNotifications(
                            allIds,
                            {
                                title:
                                    level === "DANGER"
                                        ? "Cảnh báo nguy hiểm từ thiết bị IoT"
                                        : "Cảnh báo thông số thiết bị",
                                body: `Thiết bị ${asset.assetCode}: ${payload.metricType} đạt ${payload.value} ${payload.unit}. ${
                                    level === "DANGER"
                                        ? "Đã vượt ngưỡng nguy hiểm, hệ thống đã tạo phiếu công việc khẩn cấp."
                                        : "Đã vượt ngưỡng cảnh báo, cần kiểm tra thiết bị."
                                }`,
                                type:
                                    level === "DANGER"
                                        ? "ALERT_DANGER"
                                        : "ALERT_WARNING",
                                refType: "ALERT",
                                refId: triggeredAlert.id,
                            },
                            tx,
                        );
                    }
                }
            }
            return {
                log: { ...log, id: Number(log.id) },
                alert: triggeredAlert
                    ? { ...triggeredAlert, id: Number(triggeredAlert.id) }
                    : null,
                autoWorkOrder,
            };
        });
    },

    getAssetTelemetry: async (assetId, query) => {
        const limit = Math.min(200, Number(query.limit) || 50);
        const logs = await telemetryRepository.findLogsByAsset(
            assetId,
            query.metricType,
            limit,
        );
        return logs.map((l) => ({ ...l, id: Number(l.id) }));
    },

    getAlerts: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const { rows, total } = await telemetryRepository.findAllAlerts({
            status: query.status,
            level: query.level,
            assetId: query.assetId,
            limit,
            offset,
        });
        return formatPaginated(rows, total, page, limit);
    },

    updateAlertStatus: async (alertId, status, userId) => {
        const alert = await telemetryRepository.findAlertById(alertId);
        if (!alert) throw new NotFoundException("Không tìm thấy cảnh báo");
        if (alert.status === "RESOLVED") {
            throw new AppError("Cảnh báo này đã được xử lý xong", 400);
        }
        if (status === alert.status) {
            throw new AppError(`Cảnh báo đã ở trạng thái ${status}`, 400);
        }
        if (status === "OPEN") {
            throw new AppError(
                "Không thể mở lại cảnh báo đã được tiếp nhận",
                400,
            );
        }
        const updateData = { status };
        if (status === "ACKNOWLEDGED") {
            updateData.acknowledgedBy = userId;
            updateData.acknowledgedAt = new Date();
        }
        if (status === "RESOLVED") {
            updateData.resolvedAt = new Date();
        }
        await telemetryRepository.updateAlert(alertId, updateData);
        await recordAudit({
            userId,
            action: `ALERT_${status}`,
            entityType: "ALERT",
            entityId: alertId,
            oldValue: { status: alert.status },
            newValue: { status },
        });
        return { id: Number(alertId), status };
    },
};

export default telemetryService;
