import crypto from "crypto";
import workOrderRepository from "../repository/workOrder.repository.js";
import assetRepository from "../repository/asset.repository.js";
import scheduleRepository from "../repository/schedule.repository.js";
import userRepository from "../repository/user.repository.js";
import {
    AppError,
    ForbiddenException,
    NotFoundException,
} from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import { recordAudit } from "../common/helpers/audit.helper.js";
import { withTransaction } from "../prisma/withTransaction.js";
import { db } from "../prisma/db.js";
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

// Mã phiếu
const generateWoCode = () => {
    const year = new Date().getFullYear();
    return `WO-${year}-${crypto.randomInt(100000, 1000000)}`;
};

const parseDate = (value, field) => {
    if (value === undefined || value === null || value === "") return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) {
        throw new AppError(`${field} không phải ngày giờ hợp lệ`, 400);
    }
    return d;
};

const assertTechnician = async (userId) => {
    const assignee = await userRepository.findById(userId);
    if (!assignee || !assignee.isActive || assignee.role !== "TECHNICIAN") {
        throw new AppError(
            "Người được giao phải là kỹ thuật viên đang hoạt động",
            400,
        );
    }
    return assignee;
};

// Trả máy về ACTIVE khi không còn phiếu nào giữ máy ở trạng thái bảo trì/hỏng.
const releaseAssetIfIdle = async (wo, tx) => {
    const asset = await assetRepository.findById(wo.assetId, tx);
    if (!asset || asset.status === "RETIRED" || asset.status === "ACTIVE")
        return;
    const others = await workOrderRepository.countOtherBlockingForAsset(
        wo.assetId,
        wo.id,
        tx,
    );
    if (others === 0) {
        await workOrderRepository.updateAssetStatus(wo.assetId, "ACTIVE", tx);
    }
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

        const [list, total] = await Promise.all([
            workOrderRepository.findAll({ filter, limit, offset }),
            workOrderRepository.count(filter),
        ]);
        return formatPaginated(list, total, page, limit);
    },

    getWorkOrderDetail: async (id, user) => {
        const wo = await workOrderRepository.findByIdFull(id);
        if (!wo) throw new NotFoundException("Không tìm thấy phiếu công việc");
        if (user?.role === "TECHNICIAN" && wo.assignedTo !== user.id)
            throw new ForbiddenException(
                "Bạn chỉ được xem phiếu được giao cho mình",
            );
        if (user?.role === "STAFF" && wo.reportedBy !== user.id)
            throw new ForbiddenException("Bạn chỉ được xem phiếu do mình báo");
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
                  assignedTo: payload.assignedTo,
                  autoAssign: true,
              }
            : payload;

        const scheduledStart = parseDate(
            input.scheduledStart,
            "scheduledStart",
        );
        const scheduledEnd = parseDate(input.scheduledEnd, "scheduledEnd");
        if (scheduledStart && scheduledEnd && scheduledEnd < scheduledStart) {
            throw new AppError("scheduledEnd phải sau scheduledStart", 400);
        }

        const asset = await assetRepository.findById(
            input.assetId,
            externalTx ?? db,
        );
        if (!asset) throw new NotFoundException("Thiết bị không tồn tại");
        if (asset.status === "RETIRED") {
            throw new AppError("Thiết bị đã ngừng sử dụng", 400);
        }
        let assignedTo = input.assignedTo || null;
        if (assignedTo) await assertTechnician(assignedTo);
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
            priority: input.priority ?? "MEDIUM",
            status,
            reportedBy: currentUser?.id ?? null,
            assignedTo,
            scheduledStart,
            scheduledEnd,
            estimatedCost: input.estimatedCost || null,
        });

        // Phiếu + checklist + giữ chỗ vật tư + trạng thái máy + audit + thông báo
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
                const openDowntime =
                    await workOrderRepository.findOpenDowntimeByAsset(
                        input.assetId,
                        tx,
                    );
                if (!openDowntime) {
                    await workOrderRepository.createDowntime(
                        {
                            assetId: input.assetId,
                            workOrderId: created.id,
                            startedAt: new Date(),
                        },
                        tx,
                    );
                }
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
            } else {
                // Không có người nhận việc -> báo quản lý phân công thủ công
                const managerIds = await userRepository.findManagerIds();
                await createNotifications(
                    managerIds,
                    {
                        title: "Có phiếu công việc chưa được giao",
                        body: `Phiếu ${woData.woCode} (${woData.priority}) cần được phân công`,
                        type: "WO_UNASSIGNED",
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
            // woCode có thể trùng: thử lại với mã mới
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

    updateContent: async (id, payload, actor, ip) => {
        const wo = await workOrderRepository.findByIdFull(id);
        if (!wo) throw new NotFoundException("Không tìm thấy phiếu công việc");

        const isManager = MANAGER_ROLES.includes(actor.role);
        const isAssignedTechnician =
            actor.role === "TECHNICIAN" && wo.assignedTo === actor.id;
        if (!isManager && !isAssignedTechnician) {
            throw new ForbiddenException(
                "Bạn chỉ được cập nhật phiếu được giao cho mình",
            );
        }

        const managerOnlyFields = [
            "title",
            "assetId",
            "woType",
            "priority",
            "assignedTo",
            "scheduledStart",
            "scheduledEnd",
            "estimatedCost",
            "checklists",
        ];
        if (
            !isManager &&
            managerOnlyFields.some((field) =>
                Object.prototype.hasOwnProperty.call(payload, field),
            )
        ) {
            throw new ForbiddenException(
                "Chỉ quản lý mới được chỉnh sửa thông tin phân công và kế hoạch",
            );
        }

        const contentFields = [
            "title",
            "description",
            "assetId",
            "woType",
            "priority",
            "assignedTo",
            "scheduledStart",
            "scheduledEnd",
            "estimatedCost",
            "failureCodeId",
            "rootCause",
            "resolutionNotes",
            "laborHours",
            "checklists",
        ];
        if (
            !contentFields.some((field) =>
                Object.prototype.hasOwnProperty.call(payload, field),
            )
        ) {
            throw new AppError("Không có nội dung nào được gửi để cập nhật", 400);
        }

        if (
            isAssignedTechnician &&
            ["CLOSED", "CANCELLED"].includes(wo.status)
        ) {
            throw new AppError(
                `Không thể sửa nội dung khi phiếu ở trạng thái ${wo.status}`,
                400,
            );
        }

        const updateData = {};
        for (const field of [
            "title",
            "description",
            "priority",
            "failureCodeId",
            "rootCause",
            "resolutionNotes",
            "laborHours",
            "estimatedCost",
        ]) {
            if (Object.prototype.hasOwnProperty.call(payload, field)) {
                updateData[field] = payload[field];
            }
        }

        if (payload.assetId !== undefined && payload.assetId !== wo.assetId) {
            if (
                wo.status !== "OPEN" ||
                wo.scheduleId ||
                wo.parts.length > 0
            ) {
                throw new AppError(
                    "Chỉ được đổi thiết bị của phiếu OPEN chưa gắn lịch hoặc vật tư",
                    400,
                );
            }
            const asset = await assetRepository.findById(payload.assetId);
            if (!asset) throw new NotFoundException("Thiết bị không tồn tại");
            if (asset.status === "RETIRED") {
                throw new AppError("Thiết bị đã ngừng sử dụng", 400);
            }
            updateData.assetId = payload.assetId;
        }

        if (payload.woType !== undefined && payload.woType !== wo.woType) {
            if (
                wo.status !== "OPEN" ||
                wo.woType === "EMERGENCY" ||
                payload.woType === "EMERGENCY"
            ) {
                throw new AppError(
                    "Chỉ được đổi loại công việc của phiếu OPEN không khẩn cấp",
                    400,
                );
            }
            updateData.woType = payload.woType;
        }

        if (payload.scheduledStart !== undefined) {
            updateData.scheduledStart = parseDate(
                payload.scheduledStart,
                "scheduledStart",
            );
        }
        if (payload.scheduledEnd !== undefined) {
            updateData.scheduledEnd = parseDate(
                payload.scheduledEnd,
                "scheduledEnd",
            );
        }
        const scheduledStart =
            updateData.scheduledStart !== undefined
                ? updateData.scheduledStart
                : wo.scheduledStart;
        const scheduledEnd =
            updateData.scheduledEnd !== undefined
                ? updateData.scheduledEnd
                : wo.scheduledEnd;
        if (scheduledStart && scheduledEnd && scheduledEnd < scheduledStart) {
            throw new AppError("scheduledEnd phải sau scheduledStart", 400);
        }

        let nextAssignee = wo.assignedTo;
        if (payload.assignedTo !== undefined) {
            nextAssignee = payload.assignedTo;
            if (nextAssignee) await assertTechnician(nextAssignee);
            updateData.assignedTo = nextAssignee;
            if (wo.status === "OPEN" && nextAssignee) {
                updateData.status = "ASSIGNED";
            } else if (wo.status === "ASSIGNED" && !nextAssignee) {
                updateData.status = "OPEN";
            }
        }

        const checklistInput = payload.checklists;
        if (checklistInput !== undefined) {
            if (!["OPEN", "ASSIGNED", "IN_PROGRESS", "ON_HOLD"].includes(wo.status)) {
                throw new AppError(
                    `Không thể sửa checklist khi phiếu ở trạng thái ${wo.status}`,
                    400,
                );
            }
            const ids = checklistInput
                .map((item) => item.id)
                .filter((checklistId) => checklistId !== undefined);
            if (new Set(ids).size !== ids.length) {
                throw new AppError("Checklist có ID bị trùng", 400);
            }
            if (ids.some((checklistId) => !wo.checklists.some((item) => item.id === checklistId))) {
                throw new AppError(
                    "Checklist chứa mục không thuộc phiếu công việc này",
                    400,
                );
            }
        }

        updateData.updatedAt = new Date();
        await withTransaction(async (tx) => {
            const fresh = await workOrderRepository.findByIdFull(id, tx);
            if (!fresh) throw new NotFoundException("Không tìm thấy phiếu công việc");
            if (payload.expectedUpdatedAt) {
                const expected = new Date(payload.expectedUpdatedAt).getTime();
                const actual = new Date(fresh.updatedAt).getTime();
                if (expected !== actual) {
                    throw new AppError(
                        "Phiếu vừa được người khác cập nhật, vui lòng tải lại",
                        409,
                    );
                }
            }

            if (Object.keys(updateData).length) {
                await workOrderRepository.updateWorkOrder(id, updateData, tx);
            }

            if (checklistInput !== undefined) {
                const retainedIds = new Set(
                    checklistInput
                        .map((item) => item.id)
                        .filter((checklistId) => checklistId !== undefined),
                );
                for (const item of wo.checklists) {
                    if (!retainedIds.has(item.id)) {
                        await workOrderRepository.deleteChecklist(item.id, tx);
                    } else {
                        await workOrderRepository.toggleChecklist(
                            item.id,
                            { stepNumber: item.stepNumber + 1000000 },
                            tx,
                        );
                    }
                }
                for (let index = 0; index < checklistInput.length; index++) {
                    const item = checklistInput[index];
                    const values = {
                        stepNumber: index + 1,
                        taskDescription: item.taskDescription,
                    };
                    if (item.id === undefined) {
                        await workOrderRepository.createChecklist(
                            { workOrderId: Number(id), ...values },
                            tx,
                        );
                    } else {
                        await workOrderRepository.toggleChecklist(
                            item.id,
                            values,
                            tx,
                        );
                    }
                }
            }

            await recordAudit(
                {
                    userId: actor.id,
                    action: "UPDATE_CONTENT",
                    entityType: "WORK_ORDER",
                    entityId: wo.id,
                    oldValue: {
                        title: wo.title,
                        description: wo.description,
                        assetId: wo.assetId,
                        woType: wo.woType,
                        priority: wo.priority,
                        assignedTo: wo.assignedTo,
                        scheduledStart: wo.scheduledStart,
                        scheduledEnd: wo.scheduledEnd,
                        estimatedCost: wo.estimatedCost,
                        checklists: wo.checklists.map((item) => ({
                            id: item.id,
                            stepNumber: item.stepNumber,
                            taskDescription: item.taskDescription,
                        })),
                    },
                    newValue: {
                        ...updateData,
                        ...(checklistInput !== undefined
                            ? { checklists: checklistInput }
                            : {}),
                    },
                    ipAddress: ip,
                },
                tx,
            );

            if (nextAssignee !== wo.assignedTo) {
                const ref = { refType: "WORK_ORDER", refId: wo.id };
                if (nextAssignee) {
                    await createNotification(
                        {
                            userId: nextAssignee,
                            title: "Đơn công việc mới đã được giao",
                            body: `Bạn được giao công việc ${wo.woCode}`,
                            type: "WO_ASSIGNED",
                            ...ref,
                        },
                        tx,
                    );
                }
                if (wo.assignedTo) {
                    await createNotification(
                        {
                            userId: wo.assignedTo,
                            title: nextAssignee
                                ? "Phiếu đã được giao cho người khác"
                                : "Phiếu đã được bỏ phân công",
                            body: `Phiếu ${wo.woCode} không còn thuộc bạn`,
                            type: "WO_REASSIGNED",
                            ...ref,
                        },
                        tx,
                    );
                }
            }
        });

        return await workOrderRepository.findByIdFull(id);
    },

    update: async (id, payload, actor, ip) => {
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
                await assertTechnician(payload.assignedTo);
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
            updateData.holdReason = holdReason.trim();
        }
        if (status === "CANCELLED") {
            if (!cancelReason || !cancelReason.trim()) {
                throw new AppError(
                    "Bắt buộc nhập lý do hủy phiếu (cancelReason)",
                    400,
                );
            }
            updateData.cancelReason = cancelReason.trim();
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
            const fresh = await workOrderRepository.findByIdFull(id, tx);
            if (!fresh || fresh.status !== wo.status) {
                throw new AppError(
                    "Phiếu vừa được người khác cập nhật, vui lòng tải lại",
                    409,
                );
            }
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
            const ref = { refType: "WORK_ORDER", refId: wo.id };
            const managerIds = await userRepository.findManagerIds();
            const exclude = (ids) => ids.filter((x) => x && x !== actor.id); // không tự báo cho chính mình

            if (status === "ASSIGNED") {
                const newAssignee = updateData.assignedTo ?? wo.assignedTo;
                if (newAssignee && newAssignee !== wo.assignedTo) {
                    await createNotification(
                        {
                            userId: newAssignee,
                            title: "Đơn công việc mới đã được giao",
                            body: `Bạn được giao công việc ${wo.woCode}`,
                            type: "WO_ASSIGNED",
                            ...ref,
                        },
                        tx,
                    );
                    // Báo cho người bị rút việc
                    if (wo.assignedTo) {
                        await createNotification(
                            {
                                userId: wo.assignedTo,
                                title: "Phiếu đã được giao cho người khác",
                                body: `Phiếu ${wo.woCode} không còn thuộc bạn`,
                                type: "WO_REASSIGNED",
                                ...ref,
                            },
                            tx,
                        );
                    }
                }
            }
            if (status === "IN_PROGRESS" && wo.reportedBy) {
                await createNotifications(
                    exclude([wo.reportedBy]),
                    {
                        title: "Phiếu đang được xử lý",
                        body: `Phiếu ${wo.woCode} đã bắt đầu thực hiện`,
                        type: "WO_IN_PROGRESS",
                        ...ref,
                    },
                    tx,
                );
            }
            // Thông báo khi Work Order tạm dừng
            if (status === "ON_HOLD") {
                await createNotifications(
                    exclude(managerIds),
                    {
                        title: "Phiếu công việc đã tạm dừng",
                        body: `Phiếu ${wo.woCode} đã tạm dừng. Lý do: ${updateData.holdReason}`,
                        type: "WO_ON_HOLD",
                        ...ref,
                    },
                    tx,
                );
            }
            if (status === "COMPLETED") {
                await createNotifications(
                    exclude([...managerIds, wo.reportedBy]),
                    {
                        title: "Phiếu công việc đã hoàn thành",
                        body: `Phiếu ${wo.woCode} đã hoàn thành, chờ nghiệm thu`,
                        type: "WO_COMPLETED",
                        ...ref,
                    },
                    tx,
                );
            }
            if (status === "CLOSED") {
                await createNotifications(
                    exclude([wo.assignedTo, wo.reportedBy]),
                    {
                        title: "Phiếu công việc đã được nghiệm thu",
                        body: `Phiếu ${wo.woCode} đã đóng`,
                        type: "WO_CLOSED",
                        ...ref,
                    },
                    tx,
                );
            }
            if (status === "CANCELLED") {
                await createNotifications(
                    exclude([wo.assignedTo, wo.reportedBy]),
                    {
                        title: "Phiếu công việc đã bị hủy",
                        body: `Phiếu ${wo.woCode} đã bị hủy. Lý do: ${updateData.cancelReason}`,
                        type: "WO_CANCELLED",
                        ...ref,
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
            if (payload.isCompleted && !item.isCompleted) {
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
