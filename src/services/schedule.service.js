import scheduleRepository from "../repository/schedule.repository.js";
import assetRepository from "../repository/asset.repository.js";
import workOrderService from "./workOrder.service.js";
import { NotFoundException, AppError } from "../common/helpers/error.helper.js";
import { withTransaction } from "../prisma/withTransaction.js";
import { recordAudit } from "../common/helpers/audit.helper.js";
import userRepository from "../repository/user.repository.js";
import { createNotifications } from "../common/helpers/notification.helper.js";

const scheduleService = {
    getAllSchedules: async () => {
        const list = await scheduleRepository.findAll();
        return list.sort((a, b) => a.id - b.id);
    },

    createSchedule: async (payload) => {
        const asset = await assetRepository.findById(payload.assetId);
        if (!asset) throw new NotFoundException("Thiết bị không tồn tại");

        const now = new Date();
        let nextDueDate = payload.nextDueDate
            ? new Date(payload.nextDueDate)
            : null;
        if (!nextDueDate && payload.frequencyDays) {
            //frequencyDays ngày lặp lại
            nextDueDate = new Date(
                now.getTime() + payload.frequencyDays * 24 * 60 * 60 * 1000,
            );
        }
        const currentMeter = Number(asset.currentMeter || 0);
        const nextDueMeter =
            payload.nextDueMeter ??
            (payload.meterInterval
                ? currentMeter + Number(payload.meterInterval)
                : null);
        if (asset.status === "RETIRED")
            throw new AppError(
                "Không thể tạo lịch cho thiết bị đã ngừng sử dụng",
                400,
            );
        if (nextDueDate && Number.isNaN(nextDueDate.getTime()))
            throw new AppError("nextDueDate không hợp lệ", 400);
        const { parts, ...scheduleFields } = payload;
        const created = await withTransaction(async (tx) => {
            const schedule = await scheduleRepository.create(
                {
                    ...scheduleFields,
                    assignedSpecialtyId:
                        payload.assignedSpecialtyId ||
                        asset.requiredSpecialtyId,
                    nextDueDate,
                    lastPmMeter: currentMeter,
                    nextDueMeter,
                },
                parts || [],
                tx,
            );
            await recordAudit(
                {
                    userId: actor?.id ?? null,
                    action: "CREATE_SCHEDULE",
                    entityType: "MAINTENANCE_SCHEDULE",
                    entityId: schedule.id,
                    newValue: {
                        assetId: payload.assetId,
                        title: payload.title,
                        scheduleType: payload.scheduleType,
                    },
                    ipAddress: ip,
                },
                tx,
            );
            return schedule;
        });
        return created;
    },

    // Quét tất cả lịch bảo dưỡng đến hạn (chạy qua API trigger hoặc cronjob)
    triggerDueSchedules: async (currentUser) => {
        const [schedules, busyScheduleIds] = await Promise.all([
            scheduleRepository.findAll(),
            scheduleRepository.findScheduleIdsWithOpenWorkOrders(),
        ]);
        const now = new Date();
        const generatedWorkOrders = [];
        const failed = [];
        for (const sch of schedules) {
            if (busyScheduleIds.has(sch.id)) continue;
            if (sch.assetStatus === "RETIRED") continue;
            let isDue = false;
            // Kiểm tra điều kiện thời gian (TIME_BASED / HYBRID)
            if (sch.nextDueDate) {
                const leadMs =
                    (sch.generateLeadDays || 7) * 24 * 60 * 60 * 1000;
                if (
                    new Date(sch.nextDueDate).getTime() - leadMs <=
                    now.getTime()
                ) {
                    isDue = true;
                }
            }

            // Kiểm tra điều kiện giờ chạy máy (METER_BASED / HYBRID)
            if (sch.nextDueMeter !== null && sch.currentAssetMeter !== null) {
                const leadMeter = Number(sch.generateLeadMeter || 0);
                if (
                    Number(sch.currentAssetMeter) >=
                    Number(sch.nextDueMeter) - leadMeter
                ) {
                    isDue = true;
                }
            }
            if (!isDue) continue;
            try {
                const schParts = await scheduleRepository.getScheduleParts(
                    sch.id,
                );
                const wo = await workOrderService.createWorkOrder(
                    {
                        assetId: sch.assetId,
                        title: `[PM Định kỳ] ${sch.title}`,
                        description: `Sinh tự động từ lịch bảo dưỡng #${sch.id}`,
                        woType: "PREVENTIVE",
                        priority: "MEDIUM",
                        autoAssign: true,
                        scheduleId: sch.id,
                        scheduledStart: sch.nextDueDate || now.toISOString(),
                        parts: schParts.map((sp) => ({
                            partId: sp.partId,
                            quantityNeeded: Number(sp.quantity),
                        })),
                    },
                    currentUser ?? null,
                );
                generatedWorkOrders.push(wo);
            } catch (error) {
                failed.push({ scheduleId: sch.id, reason: error.message });
            }
        }
        // Báo quản lý nếu có lịch không sinh được phiếu (ví dụ thiếu vật tư) để xử lý thủ công
        if (failed.length > 0) {
            const managerIds = await userRepository.findManagerIds();
            await createNotifications(managerIds, {
                title: "Không sinh được phiếu bảo dưỡng định kỳ",
                body: `${failed.length} lịch bảo dưỡng không sinh được phiếu: ${failed
                    .slice(0, 3)
                    .map((f) => `#${f.scheduleId} (${f.reason})`)
                    .join("; ")}`,
                type: "PM_GENERATION_FAILED",
                refType: "MAINTENANCE_SCHEDULE",
                refId: failed[0].scheduleId,
            });
        }
        return {
            scannedCount: schedules.length,
            generatedCount: generatedWorkOrders.length,
            failedCount: failed.length,
            failed,
            workOrders: generatedWorkOrders,
        };
    },
};

export default scheduleService;
