import express from "express";
import { z } from "zod";
import inventoryController from "../controllers/inventory.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";

const inventoryRouter = express.Router();

const createPartSchema = z.object({
    body: z.object({
        partCode: z.string().min(2).max(50),
        name: z.string().min(2).max(150),
        unit: z.string().min(1).max(20),
        quantityInStock: z.number().nonnegative().default(0),
        minStockLevel: z.number().nonnegative().default(5),
        unitPrice: z.number().nonnegative().default(0),
    }),
});

const issueSchema = z.object({
    params: z.object({ woPartId: z.coerce.number().int().positive() }),
    body: z.object({
        quantityIssued: z
            .number()
            .positive("Số lượng xuất phải lớn hơn 0")
            .optional(),
    }),
});

const returnSchema = z.object({
    params: z.object({ woPartId: z.coerce.number().int().positive() }),
    body: z.object({
        quantityReturned: z.number().nonnegative("Số lượng trả không hợp lệ"),
    }),
});

const movementSchema = z.object({
    body: z.object({
        partId: z.number().int().positive(),
        transactionType: z.enum(["RECEIPT", "ADJUSTMENT"]),
        quantity: z.number().refine((val) => val !== 0, "Số lượng phải khác 0"),
        supplierName: z.string().optional(),
    }),
});

/**
 * @swagger
 * /api/inventory/parts:
 *   get:
 *     summary: Lấy danh sách vật tư / phụ tùng trong kho (Admin / Manager / Technician / Inventory Staff)
 *     tags: [Inventory]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Tìm kiếm theo mã phụ tùng (partNumber/SKU) hoặc tên vật tư
 *       - in: query
 *         name: lowStock
 *         schema:
 *           type: boolean
 *         description: Lọc các vật tư đang dưới mức tồn kho tối thiểu
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Lấy danh sách vật tư thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
inventoryRouter.get(
    "/parts",
    // authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN", "INVENTORY_STAFF"),
    inventoryController.getParts,
);
/**
 * @swagger
 * /api/inventory/parts:
 *   post:
 *     summary: Tạo mới mã vật tư / phụ tùng trong kho (Admin / Manager / Inventory Staff)
 *     tags: [Inventory]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partCode
 *               - name
 *               - unit
 *             properties:
 *               partCode:
 *                 type: string
 *                 example: BRG-6205-2RS
 *               name:
 *                 type: string
 *                 example: Vòng bi cầu rãnh sâu SKF 6205-2RS
 *               unit:
 *                 type: string
 *                 example: Cái
 *               unitCost:
 *                 type: number
 *                 example: 145000
 *               currentStock:
 *                 type: number
 *                 default: 0
 *                 example: 50
 *               minStockLevel:
 *                 type: number
 *                 default: 0
 *                 example: 10
 *               locationInWarehouse:
 *                 type: string
 *                 example: Kệ B2 - Ngăn 04
 *               description:
 *                 type: string
 *                 example: Vòng bi dùng cho động cơ trục chính máy CNC
 *     responses:
 *       201:
 *         description: Tạo vật tư thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ hoặc mã vật tư đã tồn tại
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN, MANAGER hoặc INVENTORY_STAFF)
 */
inventoryRouter.post(
    "/parts",
    authorizeRoles("ADMIN", "MANAGER", "INVENTORY_STAFF"),
    validate(createPartSchema),
    inventoryController.createPart,
);
/**
 * @swagger
 * /api/inventory/transactions:
 *   get:
 *     summary: Lấy lịch sử giao dịch nhập / xuất / điều chỉnh kho
 *     tags: [Inventory]
 *     parameters:
 *       - in: query
 *         name: partId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID vật tư
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *         description: Lọc theo loại giao dịch (IN, OUT, ADJUSTMENT)
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Thời gian bắt đầu
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Thời gian kết thúc
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Lấy lịch sử giao dịch kho thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
inventoryRouter.get(
    "/transactions",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN", "INVENTORY_STAFF"),
    inventoryController.getTransactions,
);
/**
 * @swagger
 * /api/inventory/transactions:
 *   post:
 *     summary: Ghi nhận giao dịch nhập kho / xuất kho / kiểm kê điều chỉnh (Admin / Manager / Inventory Staff)
 *     tags: [Inventory]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - partId
 *               - type
 *               - quantity
 *             properties:
 *               partId:
 *                 type: integer
 *                 example: 1
 *               type:
 *                 type: string
 *                 example: IN
 *               quantity:
 *                 type: number
 *                 example: 20
 *               unitCost:
 *                 type: number
 *                 example: 145000
 *               note:
 *                 type: string
 *                 example: Nhập hàng từ nhà cung cấp theo PO-2026-11
 *     responses:
 *       201:
 *         description: Ghi nhận giao dịch kho thành công
 *       400:
 *         description: Dữ liệu không hợp lệ hoặc số lượng tồn kho không đủ để xuất
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
inventoryRouter.post(
    "/transactions",
    authorizeRoles("ADMIN", "MANAGER", "INVENTORY_STAFF"),
    validate(movementSchema),
    inventoryController.recordMovement,
);
/**
 * @swagger
 * /api/inventory/wo-parts/{woPartId}/issue:
 *   patch:
 *     summary: Xuất kho vật tư đã đặt trước cho phiếu công việc (Work Order)
 *     tags: [Inventory]
 *     parameters:
 *       - in: path
 *         name: woPartId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của bản ghi vật tư trong Work Order (WorkOrderPart)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - issuedQuantity
 *             properties:
 *               issuedQuantity:
 *                 type: number
 *                 example: 2
 *               note:
 *                 type: string
 *                 example: Đã bàn giao đủ vật tư cho kỹ thuật viên
 *     responses:
 *       200:
 *         description: Xuất vật tư cho Work Order thành công
 *       400:
 *         description: Số lượng xuất vượt quá tồn kho hoặc vượt số lượng yêu cầu
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN, MANAGER hoặc INVENTORY_STAFF)
 *       404:
 *         description: Không tìm thấy bản ghi vật tư trong Work Order
 */
inventoryRouter.patch(
    "/wo-parts/:woPartId/issue",
    authorizeRoles("ADMIN", "MANAGER", "INVENTORY_STAFF"),
    validate(issueSchema),
    inventoryController.issuePart,
);
/**
 * @swagger
 * /api/inventory/wo-parts/{woPartId}/return:
 *   patch:
 *     summary: Hoàn trả vật tư dư thừa từ Work Order về lại kho
 *     tags: [Inventory]
 *     parameters:
 *       - in: path
 *         name: woPartId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của bản ghi vật tư trong Work Order (WorkOrderPart)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - returnedQuantity
 *             properties:
 *               returnedQuantity:
 *                 type: number
 *                 example: 1
 *               note:
 *                 type: string
 *                 example: Hoàn trả 1 vòng bi chưa sử dụng, còn nguyên bao bì
 *     responses:
 *       200:
 *         description: Hoàn trả vật tư về kho thành công
 *       400:
 *         description: Số lượng hoàn trả không hợp lệ (lớn hơn số lượng đã xuất)
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy bản ghi vật tư trong Work Order
 */
inventoryRouter.patch(
    "/wo-parts/:woPartId/return",
    authorizeRoles("ADMIN", "MANAGER", "INVENTORY_STAFF", "TECHNICIAN"),
    validate(returnSchema),
    inventoryController.returnPart,
);

export default inventoryRouter;
