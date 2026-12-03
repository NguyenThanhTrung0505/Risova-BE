import express from "express";
import { z } from "zod";
import workOrderController from "../controllers/workOrder.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import {
    PRIORITIES,
    WO_STATUSES,
    WO_TYPES,
} from "../common/constants/enums.js";

const workOrderRouter = express.Router();

const createWoSchema = z.object({
    body: z.object({
        assetId: z.number().int().positive(),
        title: z.string().min(3).max(200),
        description: z.string().optional(),
        woType: z.enum(WO_TYPES),
        priority: z.enum(PRIORITIES).default("MEDIUM"),
        assignedTo: z.number().int().positive().nullable().optional(),
        autoAssign: z.boolean().default(true),
        scheduledStart: z.string().optional(),
        scheduledEnd: z.string().optional(),
        estimatedCost: z.number().nonnegative().optional(),
        checklists: z
            .array(
                z.object({
                    stepNumber: z.number().int().positive().optional(),
                    taskDescription: z.string().min(1).max(255),
                }),
            )
            .optional(),
        parts: z
            .array(
                z.object({
                    partId: z.number().int().positive(),
                    quantityNeeded: z.number().positive(),
                }),
            )
            .optional(),
    }),
});

const updateSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive() }),
    body: z.object({
        status: z.enum(WO_STATUSES).optional(),
        assignedTo: z.number().int().positive().nullable().optional(),
        holdReason: z.string().optional(),
        cancelReason: z.string().optional(),
        failureCodeId: z.number().int().positive().nullable().optional(),
        rootCause: z.string().nullable().optional(),
        resolutionNotes: z.string().nullable().optional(),
        laborHours: z.number().nonnegative().optional(),
        title: z.string().trim().min(3).max(200).optional(),
        description: z.string().nullable().optional(),
        assetId: z.number().int().positive().optional(),
        woType: z.enum(WO_TYPES).optional(),
        priority: z.enum(PRIORITIES).optional(),
        scheduledStart: z.string().datetime().nullable().optional(),
        scheduledEnd: z.string().datetime().nullable().optional(),
        estimatedCost: z.number().nonnegative().nullable().optional(),
        checklists: z
            .array(
                z.object({
                    id: z.number().int().positive().optional(),
                    stepNumber: z.number().int().positive(),
                    taskDescription: z.string().trim().min(1).max(255),
                }),
            )
            .optional(),
        expectedUpdatedAt: z.string().datetime().nullable().optional(),
    }),
});

const checklistSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
        checklistId: z.coerce.number().int().positive(),
    }),
    body: z.object({
        isCompleted: z.boolean(),
        note: z.string().optional(),
        evidenceImageUrl: z.string().url().optional(),
    }),
});

/**
 * @swagger
 * /api/work-orders:
 *   get:
 *     summary: Lấy danh sách phiếu công việc bảo trì (Work Orders)
 *     tags: [WorkOrders]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Tìm kiếm theo mã phiếu hoặc tiêu đề
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Lọc theo trạng thái phiếu (ví dụ PENDING, IN_PROGRESS, COMPLETED, CANCELLED)
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *         description: Lọc theo mức độ ưu tiên (LOW, MEDIUM, HIGH, CRITICAL)
 *       - in: query
 *         name: assetId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID thiết bị
 *       - in: query
 *         name: assignedToId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID kỹ thuật viên phụ trách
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
 *         description: Lấy danh sách Work Orders thành công
 *       401:
 *         description: Chưa đăng nhập
 */
workOrderRouter.get("/", workOrderController.getAll);
/**
 * @swagger
 * /api/work-orders/{id}:
 *   get:
 *     summary: Lấy thông tin chi tiết một phiếu công việc (Work Order)
 *     tags: [WorkOrders]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của phiếu công việc
 *     responses:
 *       200:
 *         description: Lấy chi tiết Work Order thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy Work Order
 */
workOrderRouter.get("/:id", workOrderController.getOne);
/**
 * @swagger
 * /api/work-orders:
 *   post:
 *     summary: Tạo mới phiếu công việc bảo trì / báo hỏng (Work Order)
 *     tags: [WorkOrders]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - assetId
 *               - type
 *             properties:
 *               title:
 *                 type: string
 *                 example: Kiểm tra và thay thế vòng bi trục chính máy CNC-M01
 *               description:
 *                 type: string
 *                 example: Máy phát tiếng ồn lớn và độ rung vượt ngưỡng cảnh báo khi chạy tải cao
 *               assetId:
 *                 type: integer
 *                 example: 1
 *               type:
 *                 type: string
 *                 example: CORRECTIVE
 *               priority:
 *                 type: string
 *                 default: MEDIUM
 *                 example: HIGH
 *               assignedToId:
 *                 type: integer
 *                 nullable: true
 *                 example: 3
 *               failureCodeId:
 *                 type: integer
 *                 nullable: true
 *                 example: 1
 *               dueDate:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *                 example: "2026-11-30T17:00:00Z"
 *               estimatedCost:
 *                 type: number
 *                 example: 2500000
 *               checklists:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     taskName:
 *                       type: string
 *                       example: Ngắt nguồn điện tổng và khóa an toàn (LOTO)
 *               parts:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     partId:
 *                       type: integer
 *                       example: 2
 *                     quantity:
 *                       type: number
 *                       example: 1
 *     responses:
 *       201:
 *         description: Tạo Work Order thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 */
workOrderRouter.post("/", validate(createWoSchema), workOrderController.create);
/**
 * @swagger
 * /api/work-orders/{id}:
 *   patch:
 *     summary: Cập nhật nội dung, checklist hoặc trạng thái phiếu công việc
 *     tags: [WorkOrders]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của phiếu công việc
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 example: IN_PROGRESS
 *               title:
 *                 type: string
 *                 example: Kiểm tra vòng bi trục chính
 *               description:
 *                 type: string
 *                 nullable: true
 *               assetId:
 *                 type: integer
 *               woType:
 *                 type: string
 *                 enum: [PREVENTIVE, REPAIR, EMERGENCY]
 *               priority:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH, CRITICAL]
 *               assignedTo:
 *                 type: integer
 *                 nullable: true
 *               scheduledStart:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *               scheduledEnd:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *               estimatedCost:
 *                 type: number
 *                 nullable: true
 *               failureCodeId:
 *                 type: integer
 *                 nullable: true
 *               rootCause:
 *                 type: string
 *                 nullable: true
 *               resolutionNotes:
 *                 type: string
 *                 nullable: true
 *               laborHours:
 *                 type: number
 *               checklists:
 *                 type: array
 *                 description: Gửi danh sách đầy đủ để thêm, sửa, xóa hoặc sắp xếp các bước.
 *                 items:
 *                   type: object
 *                   required: [stepNumber, taskDescription]
 *                   properties:
 *                     id:
 *                       type: integer
 *                     stepNumber:
 *                       type: integer
 *                     taskDescription:
 *                       type: string
 *               expectedUpdatedAt:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *               note:
 *                 type: string
 *                 example: Đã tiếp nhận phiếu và bắt đầu kiểm tra thiết bị
 *               actualCost:
 *                 type: number
 *                 example: 2450000
 *               laborHours:
 *                 type: number
 *                 example: 3.5
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái thành công
 *       400:
 *         description: Chuyển trạng thái không hợp lệ hoặc dữ liệu sai
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền cập nhật trạng thái này
 *       404:
 *         description: Không tìm thấy Work Order
 */
workOrderRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(updateSchema),
    workOrderController.update,
);
/**
 * @swagger
 * /api/work-orders/{id}/checklists/{checklistId}:
 *   patch:
 *     summary: Cập nhật trạng thái hoàn thành một hạng mục kiểm tra (Checklist) trong Work Order
 *     tags: [WorkOrders]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của phiếu công việc
 *       - in: path
 *         name: checklistId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của mục checklist
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - isCompleted
 *             properties:
 *               isCompleted:
 *                 type: boolean
 *                 example: true
 *               note:
 *                 type: string
 *                 example: Đã kiểm tra đạt thông số kỹ thuật
 *     responses:
 *       200:
 *         description: Cập nhật checklist thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy Work Order hoặc checklist
 */
workOrderRouter.patch(
    "/:id/checklists/:checklistId",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(checklistSchema),
    workOrderController.updateChecklist,
);

export default workOrderRouter;
