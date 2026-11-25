import workOrderRepository from "../repository/workOrder.repository.js";
import assetRepository from "../repository/asset.repository.js";
import {
    AppError,
    ForbiddenException,
    NotFoundException,
} from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import userRepository from "../repository/user.repository.js";
import { recordAudit } from "../common/helpers/audit.helper.js";
import { withTransaction } from "../prisma/withTransaction.js";
import {
    createNotification,
    createNotifications,
} from "../common/helpers/notification.helper.js";

const MANAGER_ROLES = ["ADMIN", "MANAGER"];

// Bảng chuyển trạng thái hợp lệ
const TRANSITIONS = {
    OPEN: ["ASSIGNED", "CANCELLED"],
    ASSIGNED: ["ASSIGNED", "IN_PROGRESS", "CANCELLED"], // ASSIGNED -> ASSIGNED: giao lại
    IN_PROGRESS: ["ON_HOLD", "COMPLETED", "CANCELLED"],
    ON_HOLD: ["IN_PROGRESS", "CANCELLED"],
    COMPLETED: ["CLOSED", "IN_PROGRESS"], // CLOSED: nghiệm thu, IN_PROGRESS: mở lại
    CLOSED: [],
    CANCELLED: [],
};
// Kỹ thuật viên (được giao phiếu) chỉ được chuyển sang các trạng thái này
const TECHNICIAN_TARGETS = ["IN_PROGRESS", "ON_HOLD", "COMPLETED"];

const generateWoCode = () => {
    const year = new Date().getFullYear();
    const rand = Math.floor(100000 + Math.random() * 900000);
    return `WO-${year}-${rand}`;
};

const workOrderService = {
    getWorkOrders: async (query, user) => {
        const { page, limit, offset } = parsePagination(query);
        let filter = {
            status: query.status,
            woType: query.woType,
            priority: query.priority,
            assetId: query.assetId,
            assignedTo: query.assignedTo,
            reportedBy: query.reportedBy,
            from: query.from,
            to: query.to,
            overdue: query.overdue === "true",
            search: query.search,
        };
        if (user.role === "TECHNICIAN") {
            filter.assignedTo = user.id;
        }
        if (user.role === "STAFF") {
            filter.reportedBy = user.id;
        }

        const list = await workOrderRepository.findAll({
            filter,
            limit,
            offset,
        });
        const total = await workOrderRepository.count(filter);
        return formatPaginated(list, total, page, limit);
    },

    getWorkOrderDetail: async (id) => {
        const wo = await workOrderRepository.findByIdFull(id);
        if (!wo) throw new NotFoundException("Không tìm thấy phiếu công việc");
        return wo;
    },

    createWorkOrder: async (payload, currentUser = null, options = {}) => {
        const { tx: externalTx = null, ip = null } = options;
        const isStaff = currentUser?.role === "STAFF";
        if (isStaff && payload.woType === "PREVENTIVE") {
            throw new ForbiddenException(
                "Nhân viên vận hành chỉ được báo sự cố (REPAIR hoặc EMERGENCY)",
            );
        }
        const input = isStaff
            ? {
                  assetId: payload.assetId,
                  title: payload.title,
                  description: payload.description,
                  woType: payload.woType,
                  priority: payload.priority,
                  autoAssign: true,
              }
            : payload;

        const asset = await assetRepository.findById(input.assetId);
        if (!asset) throw new NotFoundException("Thiết bị không tồn tại");
        if (asset.status === "RETIRED") {
            throw new AppError("Thiết bị đã ngừng sử dụng", 400);
        }

        // kiểm tra người được giao lệnh việc phải là kỹ thuật viên
        let assignedTo = payload.assignedTo || null;
        if (assignedTo) {
            const assignee = await userRepository.findById(assignedTo);
            if (
                !assignee ||
                !assignee.isActive ||
                assignee.role !== "TECHNICIAN"
            ) {
                throw new AppError(
                    "Người được giao phải là kỹ thuật viên đang hoạt động",
                    400,
                );
            }
        }
        let status = assignedTo ? "ASSIGNED" : "OPEN"; // được giao / hoặc chưa giao chưa thì kích hoạt auto-assign

        // Kích hoạt Auto-Assign nếu chưa chỉ định thợ
        if (!assignedTo && payload.autoAssign) {
            const bestTech = await workOrderRepository.findBestTechnician(
                asset.requiredSpecialtyId,
            );
            if (bestTech) {
                assignedTo = bestTech.id;
                status = "ASSIGNED";
            }
        }

        const buildWoData = () => ({
            woCode: generateWoCode(),
            assetId: input.assetId,
            scheduleId: input.scheduleId ?? null,
            title: input.title,
            description: input.description || null,
            woType: input.woType,
            priority: input.priority,
            status,
            reportedBy: currentUser?.id ?? null,
            assignedTo,
            scheduledStart: input.scheduledStart
                ? new Date(input.scheduledStart)
                : null,
            scheduledEnd: input.scheduledEnd
                ? new Date(input.scheduledEnd)
                : null,
            estimatedCost: input.estimatedCost || null,
        });

        // Phiếu + checklist + giữ chỗ vật tư + trạng thái máy + audit: một transaction
        const run = async (tx) => {
            const woData = buildWoData();
            const created = await workOrderRepository.createWorkOrder(
                {
                    woData,
                    checklists: input.checklists || [],
                    parts: input.parts || [],
                },
                tx,
            );
            // Sự cố khẩn cấp: máy chuyển BROKEN và ghi nhận downtime
            if (input.woType === "EMERGENCY") {
                await workOrderRepository.updateAssetStatus(
                    input.assetId,
                    "BROKEN",
                    tx,
                );
                await workOrderRepository.createDowntime(
                    {
                        assetId: input.assetId,
                        workOrderId: created.id,
                        startedAt: new Date(),
                    },
                    tx,
                );
            }
            await recordAudit(
                {
                    userId: currentUser?.id ?? null,
                    action: "CREATE_WORK_ORDER",
                    entityType: "WORK_ORDER",
                    entityId: created.id,
                    newValue: {
                        woCode: woData.woCode,
                        assetId: woData.assetId,
                        woType: woData.woType,
                        priority: woData.priority,
                        status,
                        assignedTo,
                    },
                    ipAddress: ip,
                },
                tx,
            );
            if (assignedTo) {
                await createNotification(
                    {
                        userId: assignedTo,
                        title: "Đơn công việc mới đã được giao",
                        body: `Bạn được giao công việc ${woData.woCode}`,
                        type: "WO_ASSIGNED",
                        refType: "WORK_ORDER",
                        refId: created.id,
                    },
                    tx,
                );
            }
            return created;
        };

        let created;
        if (externalTx) {
            created = await run(externalTx);
        } else {
            // woCode sinh ngẫu nhiên có thể trùng: thử lại với mã mới
            const maxRetries = 4;
            for (let attempt = 0; attempt <= maxRetries; attempt++) {
                try {
                    created = await withTransaction(run);
                    break;
                } catch (error) {
                    const isDuplicateWoCode =
                        error.code === "23505" &&
                        error.constraint?.includes("wo_code");
                    if (!isDuplicateWoCode || attempt === maxRetries) {
                        throw error;
                    }
                }
            }
        }
        return await workOrderRepository.findByIdFull(
            created.id,
            externalTx ?? db,
        );
    },

    updateStatus: async (id, payload, actor, ip) => {
        const wo = await workOrderRepository.findByIdFull(id);
        if (!wo) throw new NotFoundException("Không tìm thấy phiếu công việc");

        const {
            status,
            holdReason,
            cancelReason,
            failureCodeId,
            rootCause,
            resolutionNotes,
            laborHours,
        } = payload;

        // ---- Phân quyền theo vai trò ----
        if (!MANAGER_ROLES.includes(actor.role)) {
            if (actor.role !== "TECHNICIAN" || wo.assignedTo !== actor.id) {
                throw new ForbiddenException(
                    "Bạn chỉ được cập nhật phiếu được giao cho mình",
                );
            }
            if (!TECHNICIAN_TARGETS.includes(status)) {
                throw new ForbiddenException(
                    "Kỹ thuật viên không có quyền chuyển phiếu sang trạng thái này",
                );
            }
        }
        // ---- Kiểm tra chuyển trạng thái hợp lệ ----
        if (!TRANSITIONS[wo.status]?.includes(status)) {
            throw new AppError(
                `Không thể chuyển phiếu từ ${wo.status} sang ${status}`,
                400,
            );
        }

        const now = new Date();
        const updateData = { status };

        if (status === "ASSIGNED") {
            const assigneeId = payload.assignedTo || wo.assignedTo;
            if (!assigneeId) {
                throw new AppError(
                    "Cần chỉ định kỹ thuật viên khi chuyển sang ASSIGNED",
                    400,
                );
            }
            if (payload.assignedTo) {
                const assignee = await userRepository.findById(assigneeId);
                if (
                    !assignee ||
                    !assignee.isActive ||
                    assignee.role !== "TECHNICIAN"
                ) {
                    throw new AppError(
                        "Người được giao phải là kỹ thuật viên đang hoạt động",
                        400,
                    );
                }
                updateData.assignedTo = payload.assignedTo;
            }
        }
        if (status === "IN_PROGRESS") {
            if (!wo.actualStart) updateData.actualStart = now;
            if (wo.status === "COMPLETED") updateData.actualEnd = null; // mở lại
        }
        if (status === "ON_HOLD") {
            if (!holdReason || !holdReason.trim()) {
                throw new AppError(
                    "Bắt buộc nhập lý do tạm dừng (holdReason)",
                    400,
                );
            }
            updateData.holdReason = holdReason;
        }
        if (status === "CANCELLED") {
            if (!cancelReason || !cancelReason.trim()) {
                throw new AppError(
                    "Bắt buộc nhập lý do hủy phiếu (cancelReason)",
                    400,
                );
            }
            updateData.cancelReason = cancelReason;
        }
        if (status === "COMPLETED") {
            const uncompleted = wo.checklists.filter((c) => !c.isCompleted);
            if (uncompleted.length > 0) {
                throw new AppError(
                    `Còn ${uncompleted.length} bước checklist chưa hoàn thành`,
                    400,
                );
            }
            if (!wo.actualStart) updateData.actualStart = now;
            updateData.actualEnd = now;
            if (failureCodeId) updateData.failureCodeId = failureCodeId;
            if (rootCause) updateData.rootCause = rootCause;
            if (resolutionNotes) updateData.resolutionNotes = resolutionNotes;
            if (laborHours !== undefined) updateData.laborHours = laborHours;
        }
        if (status === "CLOSED") {
            updateData.verifiedBy = actor.id;
            updateData.closedAt = now;
        }

        await withTransaction(async (tx) => {
            if (status === "IN_PROGRESS" && wo.asset?.status !== "RETIRED") {
                await workOrderRepository.updateAssetStatus(
                    wo.assetId,
                    "MAINTENANCE",
                    tx,
                );
            }
            if (status === "CANCELLED" || status === "COMPLETED") {
                await workOrderRepository.closeOpenDowntime(wo.id, now, tx);
                // Vật tư giữ chỗ nhưng chưa xuất thì trả lại
                await workOrderRepository.releaseReservedParts(wo.id, tx);
                await releaseAssetIfIdle(wo, tx);
            }
            // Phiếu sinh từ lịch bảo dưỡng đã hoàn thành: tính chu kỳ kế tiếp
            if (status === "COMPLETED" && wo.scheduleId) {
                const sch = await scheduleRepository.findById(wo.scheduleId);
                if (sch) {
                    const patch = { lastCompletedDate: now };
                    if (sch.frequencyDays) {
                        patch.nextDueDate = new Date(
                            now.getTime() + sch.frequencyDays * 86400000,
                        );
                    }
                    if (sch.meterInterval) {
                        const meter = Number(wo.asset?.currentMeter ?? 0);
                        patch.lastPmMeter = meter;
                        patch.nextDueMeter = meter + Number(sch.meterInterval);
                    }
                    await scheduleRepository.update(sch.id, patch, tx);
                }
            }
            await workOrderRepository.updateWorkOrder(id, updateData, tx);
            await recordAudit(
                {
                    userId: actor.id,
                    action: "UPDATE_STATUS",
                    entityType: "WORK_ORDER",
                    entityId: wo.id,
                    oldValue: { status: wo.status, assignedTo: wo.assignedTo },
                    newValue: updateData,
                    ipAddress: ip,
                },
                tx,
            );
            if (status === "ASSIGNED") {
                const newAssignee = updateData.assignedTo ?? wo.assignedTo;
                // Chỉ thông báo khi thực sự thay đổi người được giao
                if (newAssignee && newAssignee !== wo.assignedTo) {
                    await createNotification(
                        {
                            userId: newAssignee,
                            title: "Đơn công việc mới đã được giao",
                            body: `Bạn được giao công việc ${wo.woCode}`,
                            type: "WO_ASSIGNED",
                            refType: "WORK_ORDER",
                            refId: wo.id,
                        },
                        tx,
                    );
                }
            }
            // Thông báo khi Work Order tạm dừng
            if (status === "ON_HOLD") {
                await createNotifications(
                    managerIds,
                    {
                        title: "Phiếu công việc đã tạm dừng",
                        body: `Phiếu ${wo.woCode} đã tạm dừng. Lý do: ${holdReason}`,
                        type: "WO_ON_HOLD",
                        refType: "WORK_ORDER",
                        refId: wo.id,
                    },
                    tx,
                );
            }
            if (status === "COMPLETED") {
                await createNotifications(
                    notifyUserIds,
                    {
                        title: "Phiếu công việc đã hoàn thành",
                        body: `Phiếu ${wo.woCode} đã hoàn thành`,
                        type: "WO_COMPLETED",
                        refType: "WORK_ORDER",
                        refId: wo.id,
                    },
                    tx,
                );
            }
            if (status === "CANCELLED" && wo.assignedTo) {
                await createNotification(
                    {
                        userId: wo.assignedTo,
                        title: "Phiếu công việc đã bị hủy",
                        body: `Phiếu ${wo.woCode} đã bị hủy. Lý do: ${cancelReason}`,
                        type: "WO_CANCELLED",
                        refType: "WORK_ORDER",
                        refId: wo.id,
                    },
                    tx,
                );
            }
        });
        return await workOrderRepository.findByIdFull(id);
    },

    updateChecklistItem: async (woId, checklistId, payload, actor, ip) => {
        const wo = await workOrderRepository.findByIdFull(woId);
        if (!wo) throw new NotFoundException("Không tìm thấy phiếu công việc");

        if (!MANAGER_ROLES.includes(actor.role) && wo.assignedTo !== actor.id) {
            throw new ForbiddenException(
                "Bạn chỉ được cập nhật checklist của phiếu được giao cho mình",
            );
        }
        if (!["ASSIGNED", "IN_PROGRESS"].includes(wo.status)) {
            throw new AppError(
                `Không thể sửa checklist khi phiếu ở trạng thái ${wo.status}`,
                400,
            );
        }
        const item = wo.checklists.find((c) => c.id === Number(checklistId));
        if (!item) throw new NotFoundException("Không tìm thấy bước checklist");

        await withTransaction(async (tx) => {
            await workOrderRepository.toggleChecklist(
                checklistId,
                {
                    isCompleted: payload.isCompleted,
                    note: payload.note ?? item.note,
                    evidenceImageUrl:
                        payload.evidenceImageUrl ?? item.evidenceImageUrl,
                    completedBy: payload.isCompleted ? actor.id : null,
                    completedAt: payload.isCompleted ? new Date() : null,
                },
                tx,
            );
            await recordAudit(
                {
                    userId: actor.id,
                    action: "UPDATE_CHECKLIST",
                    entityType: "WORK_ORDER",
                    entityId: wo.id,
                    oldValue: {
                        checklistId: item.id,
                        isCompleted: item.isCompleted,
                    },
                    newValue: {
                        checklistId: item.id,
                        isCompleted: payload.isCompleted,
                    },
                    ipAddress: ip,
                },
                tx,
            );
            // Kiểm tra toàn bộ checklist đã hoàn thành chưa
            if (payload.isCompleted) {
                const allCompleted = wo.checklists.every(
                    (c) => c.id === Number(checklistId) || c.isCompleted,
                );
                if (allCompleted) {
                    const managerIds = await userRepository.findManagerIds();
                    await createNotifications(
                        managerIds,
                        {
                            title: "Công việc đã sẵn sàng nghiệm thu",
                            body: `Phiếu ${wo.woCode} đã hoàn thành toàn bộ checklist`,
                            type: "WO_READY_FOR_VERIFICATION",
                            refType: "WORK_ORDER",
                            refId: wo.id,
                        },
                        tx,
                    );
                }
            }
        });
        return await workOrderRepository.findByIdFull(woId);
    },
};

export default workOrderService;
