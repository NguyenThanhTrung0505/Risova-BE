import inventoryRepository from "../repository/inventory.repository.js";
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
import { ACTIVE_WO_STATUSES } from "../common/constants/enums.js";
import userRepository from "../repository/user.repository.js";
import {
    createNotification,
    createNotifications,
} from "../common/helpers/notification.helper.js";

const inventoryService = {
    getParts: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        let parts = await inventoryRepository.findAllParts();
        if (query.lowStock === "true") {
            parts = parts.filter(
                (p) => Number(p.quantityInStock) <= Number(p.minStockLevel),
            );
        }
        if (query.search) {
            const keyword = query.search.toLowerCase();
            parts = parts.filter(
                (p) =>
                    p.partCode.toLowerCase().includes(keyword) ||
                    p.name.toLowerCase().includes(keyword),
            );
        }
        parts.sort((a, b) => a.id - b.id);
        const mapped = parts.map((p) => {
            const stock = Number(p.quantityInStock);
            const reserved = Number(p.reservedQuantity);
            return {
                ...p,
                availableQuantity: Math.max(0, stock - reserved),
                isLowStock: stock <= Number(p.minStockLevel),
            };
        });
        return formatPaginated(
            mapped.slice(offset, offset + limit), //item
            mapped.length,
            page,
            limit,
        );
    },

    createPart: async (data, actor, ip) => {
        return await withTransaction(async (tx) => {
            const { quantityInStock = 0, ...partFields } = data;
            // Tồn đầu kỳ ghi qua giao dịch RECEIPT để lịch sử kho luôn khớp số tồn
            const part = await inventoryRepository.createPart(
                { ...partFields, quantityInStock },
                tx,
            );
            if (Number(quantityInStock) > 0) {
                //phải có chênh lệch mới đẩy vô transaction
                await inventoryRepository.createTransaction(
                    {
                        partId: part.id,
                        transactionType: "RECEIPT",
                        quantity: Number(quantityInStock),
                        performedBy: actor.id,
                        supplierName: "Tồn đầu kỳ",
                    },
                    tx,
                );
            }
            await recordAudit(
                {
                    userId: actor.id,
                    action: "CREATE_SPARE_PART",
                    entityType: "SPARE_PART",
                    entityId: part.id,
                    newValue: { partCode: part.partCode, quantityInStock },
                    ipAddress: ip,
                },
                tx,
            );
            return part;
        });
    },

    // Nhập kho (RECEIPT) hoặc Kiểm kê điều chỉnh (ADJUSTMENT)
    recordStockMovement: async (
        { partId, transactionType, quantity, supplierName },
        actor,
        ip,
    ) => {
        return await withTransaction(async (tx) => {
            const part = await inventoryRepository.findPartById(partId, tx);
            if (!part) throw new NotFoundException("Vật tư không tồn tại");
            const currentStock = Number(part.quantityInStock);
            const qty = Number(quantity);
            if (transactionType === "RECEIPT" && qty <= 0) {
                throw new AppError("Số lượng nhập kho phải lớn hơn 0", 400);
            }
            const newStock = currentStock + qty; // cập nhật mới
            if (newStock < 0) {
                throw new AppError("Tồn kho sau điều chỉnh không thể âm", 400);
            }
            await inventoryRepository.updatePart(
                partId,
                { quantityInStock: newStock },
                tx,
            );
            const txn = await inventoryRepository.createTransaction(
                {
                    partId,
                    transactionType,
                    quantity: qty,
                    performedBy: actor.id,
                    supplierName: supplierName || null,
                },
                tx,
            );
            await recordAudit(
                {
                    userId: actor.id,
                    action:
                        transactionType === "RECEIPT"
                            ? "STOCK_RECEIPT"
                            : "ADJUST_STOCK",
                    entityType: "SPARE_PART",
                    entityId: partId,
                    oldValue: { quantityInStock: currentStock },
                    newValue: { quantityInStock: newStock, quantity: qty },
                    ipAddress: ip,
                },
                tx,
            );
            if (newStock <= Number(part.minStockLevel)) {
                const managerIds = await userRepository.findManagerIds();
                const inventoryStaffIds =
                    await userRepository.findInventoryStaffIds();
                const allIds = [...managerIds, ...inventoryStaffIds];
                if (managerIds.length > 0) {
                    await createNotifications(
                        allIds,
                        {
                            title: "Cảnh báo vật tư sắp hết",
                            body: `Vật tư ${part.partCode} - ${part.name} chỉ còn ${newStock} ${part.unit}`,
                            type: "LOW_STOCK",
                            refType: "SPARE_PART",
                            refId: partId,
                        },
                        tx,
                    );
                }
            }
            const wasLowStock = currentStock <= Number(part.minStockLevel);
            const isLowStock = newStock <= Number(part.minStockLevel);
            if (!wasLowStock && isLowStock) {
                const managerIds = await userRepository.findManagerIds();
                const inventoryStaffIds =
                    await userRepository.findInventoryStaffIds();
                const allIds = [...managerIds, ...inventoryStaffIds];
                if (allIds.length > 0) {
                    await createNotifications(
                        allIds,
                        {
                            title: "Cảnh báo tồn kho thấp",
                            body: `Vật tư ${part.partCode} - ${part.name} đã xuống dưới mức tồn tối thiểu`,
                            type: "LOW_STOCK",
                            refType: "SPARE_PART",
                            refId: partId,
                        },
                        tx,
                    );
                }
            }
            return {
                part: await inventoryRepository.findPartById(partId, tx),
                transaction: txn,
            };
        });
    },

    // Thủ kho duyệt xuất vật tư cho Work Order (RESERVED -> ISSUED) (giữ chỗ -> xuất kho)
    issueWorkOrderPart: async (woPartId, { quantityIssued }, actor, ip) => {
        return await withTransaction(async (tx) => {
            const woPart = await inventoryRepository.findWoPartById(
                woPartId,
                tx,
            );
            if (!woPart)
                throw new NotFoundException(
                    "Không tìm thấy yêu cầu vật tư của phiếu",
                );
            if (woPart.status !== "RESERVED") {
                throw new AppError(
                    `Không thể xuất vật tư ở trạng thái ${woPart.status}`,
                    400,
                );
            }
            const wo = await inventoryRepository.findWorkOrderById(
                woPart.workOrderId,
                tx,
            );
            if (!wo || !ACTIVE_WO_STATUSES.includes(wo.status)) {
                throw new AppError(
                    "Chỉ xuất vật tư cho phiếu đang xử lý (chưa hoàn thành hoặc hủy)",
                    400,
                );
            }
            const part = await inventoryRepository.findPartById(
                woPart.partId,
                tx,
            );
            if (!part) throw new NotFoundException("Vật tư không tồn tại");

            const issueQty = Number(quantityIssued ?? woPart.quantityNeeded);
            if (!(issueQty > 0)) {
                throw new AppError("Số lượng xuất phải lớn hơn 0", 400);
            }
            const currentStock = Number(part.quantityInStock);
            const currentReserved = Number(part.reservedQuantity);
            if (issueQty > currentStock) {
                throw new AppError(
                    `Tồn kho không đủ (Hiện có: ${currentStock} ${part.unit})`,
                    409,
                );
            }
            const newStock = currentStock - issueQty;
            const newReserved = Math.max(
                0,
                currentReserved - Number(woPart.quantityNeeded),
            );
            await inventoryRepository.updatePart(
                part.id,
                { quantityInStock: newStock, reservedQuantity: newReserved },
                tx,
            );
            await inventoryRepository.updateWoPart(
                woPartId,
                {
                    quantityIssued: issueQty,
                    status: "ISSUED",
                    approvedBy: actor.id,
                    approvedAt: new Date(),
                },
                tx,
            );
            await inventoryRepository.createTransaction(
                {
                    partId: part.id,
                    workOrderId: woPart.workOrderId,
                    transactionType: "ISSUE",
                    quantity: -Math.abs(issueQty),
                    performedBy: actor.id,
                },
                tx,
            );
            await recordAudit(
                {
                    userId: actor.id,
                    action: "ISSUE_PART",
                    entityType: "WORK_ORDER",
                    entityId: woPart.workOrderId,
                    oldValue: { quantityInStock: currentStock },
                    newValue: {
                        partId: part.id,
                        quantityIssued: issueQty,
                        quantityInStock: newStock,
                    },
                    ipAddress: ip,
                },
                tx,
            );
            if (wo.assignedTo) {
                await createNotification(
                    {
                        userId: wo.assignedTo,
                        title: "Vật tư đã được xuất kho",
                        body: `Vật tư ${part.name} đã được thủ kho xuất cho phiếu ${wo.woCode}`,
                        type: "PART_ISSUED",
                        refType: "WORK_ORDER",
                        refId: wo.id,
                    },
                    tx,
                );
            }
            return await inventoryRepository.findWoPartById(woPartId, tx);
        });
    },

    // Hoàn trả vật tư thừa sau khi sửa xong (RETURN)
    returnWorkOrderPart: async (woPartId, { quantityReturned }, actor, ip) => {
        return await withTransaction(async (tx) => {
            const woPart = await inventoryRepository.findWoPartById(
                woPartId,
                tx,
            );
            if (!woPart || woPart.status !== "ISSUED") {
                throw new AppError(
                    "Chỉ có thể trả vật tư đã xuất (ISSUED)",
                    400,
                );
            }
            // Kỹ thuật viên chỉ được trả vật tư của phiếu được giao cho mình
            if (actor.role === "TECHNICIAN") {
                const wo = await inventoryRepository.findWorkOrderById(
                    woPart.workOrderId,
                    tx,
                );
                if (!wo || wo.assignedTo !== actor.id) {
                    throw new ForbiddenException(
                        "Bạn chỉ được trả vật tư của phiếu được giao cho mình",
                    );
                }
            }
            const returnQty = Number(quantityReturned);
            const issuedQty = Number(woPart.quantityIssued);
            if (!(returnQty >= 0) || returnQty > issuedQty) {
                throw new AppError("Số lượng hoàn trả không hợp lệ", 400);
            }
            const part = await inventoryRepository.findPartById(
                woPart.partId,
                tx,
            );
            const consumedQty = issuedQty - returnQty;
            if (returnQty > 0) {
                await inventoryRepository.updatePart(
                    part.id,
                    {
                        quantityInStock:
                            Number(part.quantityInStock) + returnQty,
                    },
                    tx,
                );
                await inventoryRepository.createTransaction(
                    {
                        partId: part.id,
                        workOrderId: woPart.workOrderId,
                        transactionType: "RETURN",
                        quantity: returnQty,
                        performedBy: actor.id,
                    },
                    tx,
                );
            }
            await inventoryRepository.updateWoPart(
                woPartId,
                { quantityConsumed: consumedQty, status: "CONSUMED" },
                tx,
            );
            await recordAudit(
                {
                    userId: actor.id,
                    action: "RETURN_PART",
                    entityType: "WORK_ORDER",
                    entityId: woPart.workOrderId,
                    newValue: {
                        partId: part.id,
                        returned: returnQty,
                        consumed: consumedQty,
                    },
                    ipAddress: ip,
                },
                tx,
            );
            return await inventoryRepository.findWoPartById(woPartId, tx);
        });
    },

    getTransactions: async (query) => {
        const { page, limit, offset } = parsePagination(query);
        const { rows, total } = await inventoryRepository.findTransactions({
            partId: query.partId,
            workOrderId: query.workOrderId,
            transactionType: query.transactionType,
            from: query.from,
            to: query.to,
            limit,
            offset,
        });
        return formatPaginated(rows, total, page, limit);
    },
};

export default inventoryService;
