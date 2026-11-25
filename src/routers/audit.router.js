import express from "express";
import auditController from "../controllers/audit.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { z } from "zod";
import { validate } from "../common/middlewares/validate.middleware.js";

export const auditQuerySchema = z.object({
    query: z
        .object({
            page: z.coerce.number().int().min(1).default(1),
            limit: z.coerce.number().int().min(1).max(100).default(20),
            userId: z.coerce.number().int().positive().optional(),
            action: z.string().trim().max(50).optional(),
            entityType: z.string().trim().max(50).optional(),
            entityId: z.string().trim().max(50).optional(),
            from: z.coerce.date().optional(),
            to: z.coerce.date().optional(),
        })
        .refine((data) => !data.from || !data.to || data.from <= data.to, {
            message:
                "Ngày bắt đầu (from) phải nhỏ hơn hoặc bằng ngày kết thúc (to)",
            path: ["to"],
        }),
});
export const auditIdSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive() }),
});

const auditRouter = express.Router();

/**
 * @swagger
 * /api/audit-logs:
 *   get:
 *     summary: Lấy danh sách nhật ký hoạt động hệ thống (Chỉ ADMIN)
 *     tags: [AuditLogs]
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID người thực hiện hành động
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *         description: Lọc theo loại hành động (ví dụ CREATE, UPDATE, DELETE, LOGIN)
 *       - in: query
 *         name: entityType
 *         schema:
 *           type: string
 *         description: Lọc theo đối tượng tác động (ví dụ Asset, WorkOrder, User, Inventory)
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
 *         description: Lấy danh sách nhật ký hoạt động thành công
 *       400:
 *         description: Tham số truy vấn không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Chỉ ADMIN)
 */
auditRouter.get(
    "/",
    authorizeRoles("ADMIN"),
    validate(auditQuerySchema),
    auditController.findAll,
);

/**
 * @swagger
 * /api/audit-logs/{id}:
 *   get:
 *     summary: Lấy chi tiết một bản ghi nhật ký hoạt động (Manager)
 *     tags: [AuditLogs]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của bản ghi audit log
 *     responses:
 *       200:
 *         description: Lấy chi tiết audit log thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu MANAGER)
 *       404:
 *         description: Không tìm thấy bản ghi nhật ký
 */
auditRouter.get(
    "/:id",
    authorizeRoles("MANAGER"),
    validate(auditIdSchema),
    auditController.findById,
);

export default auditRouter;
