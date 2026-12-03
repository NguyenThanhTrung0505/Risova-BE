import { and, or } from "@prisma/orm-postgres/orm-client";
import { db } from "../prisma/db.ts";
import { ACTIVE_WO_STATUSES } from "../common/constants/enums.js";

const buildQuery = async (filter) => {
    let query = db.orm.public.WorkOrders;
    const {
        status,
        woType,
        priority,
        assetId,
        assignedTo,
        reportedBy,
        from,
        to,
        overdue,
        search,
    } = filter;
    const conditions = {};
    if (status) conditions.status = status;
    if (woType) conditions.woType = woType;
    if (priority) conditions.priority = priority;
    if (assetId) conditions.assetId = Number(assetId);
    if (assignedTo) conditions.assignedTo = Number(assignedTo);
    if (reportedBy) conditions.reportedBy = Number(reportedBy);
    if (Object.keys(conditions).length) query = query.where(conditions);
    if (from) query = query.where((wo) => wo.createdAt.gte(new Date(from)));
    if (to) query = query.where((wo) => wo.createdAt.lt(new Date(to)));
    if (overdue) {
        // work_orders KHÔNG có cột due_date -> dùng scheduled_end làm hạn hoàn thành
        query = query.where((wo) =>
            and(
                wo.scheduledEnd.lt(new Date()),
                wo.status.notIn(["COMPLETED", "CLOSED", "CANCELLED"]),
            ),
        );
    }
    if (search?.trim()) {
        const keyword = search.trim();
        const assets = await db.orm.public.Assets.where((a) =>
            a.assetCode.ilike(keyword),
        )
            .select("id")
            .all();
        const assetIds = assets.map((a) => a.id);
        query = query.where((wo) =>
            or(
                wo.woCode.ilike(keyword),
                wo.title.ilike(keyword),
                ...(assetIds.length ? [wo.assetId.in(assetIds)] : []),
            ),
        );
    }
    return query;
};

const workOrderRepository = {
    count: async (filter) => {
        const query = await buildQuery(filter);
        const result = await query.aggregate((a) => ({ total: a.count() }));
        return Number(result.total);
    },

    findAll: async ({ filter, limit, offset }) => {
        const query = await buildQuery(filter);
        const orders = await query
            .orderBy((wo) => wo.id.desc())
            .offset(offset)
            .limit(limit)
            .all();

        // 6. Lấy thông tin liên quan
        const assetIds = [...new Set(orders.map((wo) => wo.assetId))];

        // nào không có thì bỏ faltMap làm mảng kiểu [{}] khác với map thường
        const userIds = [
            ...new Set(
                orders.flatMap((wo) =>
                    [wo.assignedTo, wo.reportedBy].filter(Boolean),
                ),
            ),
        ];

        const [assets, users] = await Promise.all([
            assetIds.length
                ? db.orm.public.Assets.where((a) => a.id.in(assetIds))
                      .select("id", "assetCode", "name")
                      .all()
                : [],

            userIds.length
                ? db.orm.public.Users.where((u) => u.id.in(userIds))
                      .select("id", "fullName")
                      .all()
                : [],
        ]);

        const assetMap = new Map(assets.map((a) => [a.id, a]));
        const userMap = new Map(users.map((u) => [u.id, u]));

        return orders.map((wo) => ({
            ...wo,
            assetCode: assetMap.get(wo.assetId)?.assetCode || null,
            assetName: assetMap.get(wo.assetId)?.name || null,
            assigneeName: userMap.get(wo.assignedTo)?.fullName || null,
            reporterName: userMap.get(wo.reportedBy)?.fullName || null,
        }));
    },
    findByIdFull: async (id, tx = db) => {
        const woId = Number(id);
        const wo = await tx.orm.public.WorkOrders.where({ id: woId }).first();
        if (!wo) return null;
        const asset = await tx.orm.public.Assets.where({
            id: wo.assetId,
        }).first();
        const failureCode = wo.failureCodeId
            ? await tx.orm.public.FailureCodes.where({
                  id: wo.failureCodeId,
              }).first()
            : null;
        const checklists = await tx.orm.public.WorkOrderChecklists.where({
            workOrderId: woId,
        }).all();
        const woParts = await tx.orm.public.WorkOrderParts.where({
            workOrderId: woId,
        }).all();
        const downtimes = await tx.orm.public.DowntimeEvents.where({
            workOrderId: woId,
        }).all();
        // Lấy danh sách ID vật tư
        const partIds = [];
        for (const item of woParts) {
            if (!partIds.includes(item.partId)) {
                partIds.push(item.partId);
            }
        }
        //Lấy danh sách ID người dùng
        const userIds = [];
        const relatedUserIds = [wo.assignedTo, wo.reportedBy, wo.verifiedBy];
        for (const userId of relatedUserIds) {
            if (userId && !userIds.includes(userId)) {
                userIds.push(userId);
            }
        }
        // Lấy thông tin vật tư
        let spareParts = [];
        if (partIds.length > 0) {
            spareParts = await tx.orm.public.SpareParts.where((p) =>
                p.id.in(partIds),
            ).all();
        }
        // Lấy thông tin người dùng
        let users = [];
        if (userIds.length > 0) {
            users = await tx.orm.public.Users.where((u) => u.id.in(userIds))
                .select("id", "fullName", "employeeCode")
                .all();
        }
        // Tìm thông tin vật tư theo ID
        const getPart = (partId) => {
            return spareParts.find((p) => p.id === partId);
        };
        // Tìm thông tin người dùng theo ID
        const getUser = (userId) => {
            return users.find((u) => u.id === userId);
        };
        // Tạo thông tin người dùng
        const person = (userId) => {
            if (!userId) return null;

            const user = getUser(userId);

            return {
                id: userId,
                fullName: user?.fullName,
                employeeCode: user?.employeeCode,
            };
        };
        return {
            ...wo,
            asset,
            assetCode: asset?.assetCode ?? null,
            assetName: asset?.name ?? null,
            failureCode,
            assignee: person(wo.assignedTo),
            reporter: person(wo.reportedBy),
            verifier: person(wo.verifiedBy),
            assigneeName: getUser(wo.assignedTo)?.fullName ?? null,
            reporterName: getUser(wo.reportedBy)?.fullName ?? null,
            checklists: checklists.sort((a, b) => a.stepNumber - b.stepNumber),
            parts: woParts.map((wp) => {
                const part = getPart(wp.partId);
                return {
                    ...wp,
                    partCode: part?.partCode,
                    partName: part?.name,
                    unit: part?.unit,
                };
            }),
            downtimeEvents: downtimes,
        };
    },

    // Auto-Assign: technician active, available, đúng chuyên môn; ít việc nhất, skill cao nhất
    findBestTechnician: async (requiredSpecialtyId) => {
        const [userTechnician, userSpecialties, activeWorkOrders] =
            await Promise.all([
                db.orm.public.Users.where({
                    role: "TECHNICIAN",
                    isActive: true,
                    isAvailable: true,
                }).all(),
                db.orm.public.UserSpecialties.where({
                    specialtyId: Number(requiredSpecialtyId),
                }).all(),
                db.orm.public.WorkOrders.where(
                    (w) => w.status.in(["ASSIGNED", "IN_PROGRESS"]), //được giao và đang thực hiện
                )
                    .select("assignedTo", "status")
                    .all(),
            ]);
        // lấy skill
        const specialtiesMap = new Map(
            userSpecialties.map((us) => [us.userId, us.skillLevel || 1]),
        );
        // tìm các ứng viên thích hợp
        const candidates = userTechnician.filter(
            (t) => specialtiesMap.has(t.id), //check có chưa tech.id không
        );
        if (candidates.length === 0) return null;
        //đếm số công việc
        const workloadMap = new Map();
        for (const wo of activeWorkOrders) {
            const employeeId = wo.assignedTo;
            if (!employeeId) continue;
            const currentCount = workloadMap.get(employeeId) ?? 0;
            workloadMap.set(employeeId, currentCount + 1);
        }
        candidates.sort((a, b) => {
            const loadA = workloadMap.get(a.id) || 0;
            const loadB = workloadMap.get(b.id) || 0;
            if (loadA !== loadB) return loadA - loadB; // ít việc hơn lên trước
            return (
                (specialtiesMap.get(b.id) || 1) -
                (specialtiesMap.get(a.id) || 1)
            ); // skill cao hơn lên trước
        });
        return candidates[0];
    },

    // Tạo phiếu + checklist + vật tư và giữ chỗ vật tư (cộng reservedQuantity)
    createWorkOrder: async (
        { woData, checklists = [], parts = [] },
        tx = db,
    ) => {
        const created = await tx.orm.public.WorkOrders.create(woData);
        for (let i = 0; i < checklists.length; i++) {
            await tx.orm.public.WorkOrderChecklists.create({
                workOrderId: created.id,
                stepNumber: checklists[i].stepNumber || i + 1,
                taskDescription: checklists[i].taskDescription,
            });
        }
        for (const item of parts) {
            const part = await tx.orm.public.SpareParts.where({
                id: Number(item.partId),
            }).first();
            if (!part || !part.isActive) {
                const error = new Error(
                    `Vật tư #${item.partId} không tồn tại hoặc đã ngừng sử dụng`,
                );
                error.statusCode = 404;
                throw error;
            }
            await tx.orm.public.WorkOrderParts.create({
                workOrderId: created.id,
                partId: item.partId,
                quantityNeeded: item.quantityNeeded,
                status: "RESERVED",
            });
            await tx.orm.public.SpareParts.where({ id: part.id }).update({
                reservedQuantity:
                    Number(part.reservedQuantity) + Number(item.quantityNeeded),
            });
        }
        return created;
    },

    // Hủy giữ chỗ các vật tư chưa xuất (RESERVED -> RELEASED) và trả lại reservedQuantity
    releaseReservedParts: async (workOrderId, tx = db) => {
        const woParts = await tx.orm.public.WorkOrderParts.where({
            workOrderId: Number(workOrderId),
            status: "RESERVED",
        }).all();
        for (const wp of woParts) {
            const part = await tx.orm.public.SpareParts.where({
                id: wp.partId,
            }).first();
            if (part) {
                await tx.orm.public.SpareParts.where({ id: part.id }).update({
                    reservedQuantity: Math.max(
                        0,
                        Number(part.reservedQuantity) -
                            Number(wp.quantityNeeded),
                    ),
                });
            }
            await tx.orm.public.WorkOrderParts.where({ id: wp.id }).update({
                status: "RELEASED",
            });
        }
    },

    // Số phiếu khác của thiết bị còn giữ máy ở trạng thái bảo trì / hỏng
    countOtherBlockingForAsset: async (assetId, excludeWoId, tx = db) => {
        const rows = await tx.orm.public.WorkOrders.where({
            assetId: Number(assetId),
        })
            .select("id", "status", "woType")
            .all();
        return rows.filter(
            (r) =>
                r.id !== Number(excludeWoId) &&
                ACTIVE_WO_STATUSES.includes(r.status) &&
                (["IN_PROGRESS", "ON_HOLD"].includes(r.status) ||
                    r.woType === "EMERGENCY"),
        ).length;
    },

    updateWorkOrder: async (id, data, tx = db) => {
        return await tx.orm.public.WorkOrders.where({ id: Number(id) }).update(
            data,
        );
    },

    updateAssetStatus: async (assetId, status, tx = db) => {
        return await tx.orm.public.Assets.where({ id: Number(assetId) }).update(
            { status },
        );
    },

    toggleChecklist: async (checklistId, data, tx = db) => {
        return await tx.orm.public.WorkOrderChecklists.where({
            id: Number(checklistId),
        }).update(data);
    },

    createChecklist: async (data, tx = db) => {
        return await tx.orm.public.WorkOrderChecklists.create(data);
    },

    deleteChecklist: async (checklistId, tx = db) => {
        return await tx.orm.public.WorkOrderChecklists.where({
            id: Number(checklistId),
        }).delete();
    },

    createDowntime: async ({ assetId, workOrderId, startedAt }, tx = db) => {
        return await tx.orm.public.DowntimeEvents.create({
            assetId,
            workOrderId,
            startedAt,
        });
    },

    findOpenDowntimeByAsset: async (assetId, tx = db) => {
        const events = await tx.orm.public.DowntimeEvents.where({
            assetId: Number(assetId),
        }).all();
        return events.find((e) => !e.endedAt) ?? null;
    },

    closeOpenDowntime: async (workOrderId, endedAt, tx = db) => {
        const events = await tx.orm.public.DowntimeEvents.where({
            workOrderId: Number(workOrderId),
        }).all();
        for (const ev of events) {
            if (!ev.endedAt) {
                await tx.orm.public.DowntimeEvents.where({ id: ev.id }).update({
                    endedAt,
                });
            }
        }
    },

    // Phiếu EMERGENCY còn sống của thiết bị (tránh IoT sinh trùng phiếu khẩn cấp)
    findActiveEmergencyByAsset: async (assetId, tx = db) => {
        const rows = await tx.orm.public.WorkOrders.where({
            assetId: Number(assetId),
            woType: "EMERGENCY",
        })
            .select("id", "status")
            .all();
        return rows.find((r) => ACTIVE_WO_STATUSES.includes(r.status)) ?? null;
    },
};

export default workOrderRepository;
