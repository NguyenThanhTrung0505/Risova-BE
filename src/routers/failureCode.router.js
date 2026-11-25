import express from "express";
import { z } from "zod";
import failureCodeController from "../controllers/failureCode.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";

const failureCodeRouter = express.Router();

const createFailureCodeSchema = z.object({
    body: z.object({
        code: z.string().min(2).max(30),
        name: z.string().min(2).max(150),
        category: z.string().max(50).nullable().optional(),
    }),
});

const updateFailureCodeSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
    body: z.object({
        code: z.string().min(2).max(30).nullable().optional(),
        name: z.string().min(2).max(150).nullable().optional(),
        category: z.string().max(50).nullable().optional(),
        isActive: z.boolean().nullable().optional(),
    }),
});

const deleteFailureCodeSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
});

/**
 * @swagger
 * /api/failure-codes:
 *   get:
 *     summary: Lấy danh sách toàn bộ mã lỗi thiết bị (Failure Codes)
 *     tags: [FailureCodes]
 *     responses:
 *       200:
 *         description: Lấy danh sách mã lỗi thành công
 *       401:
 *         description: Chưa đăng nhập
 */
failureCodeRouter.get("/", failureCodeController.getAll);
/**
 * @swagger
 * /api/failure-codes:
 *   post:
 *     summary: Tạo mới mã lỗi thiết bị (Admin / Manager / Technician)
 *     tags: [FailureCodes]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *               - name
 *             properties:
 *               code:
 *                 type: string
 *                 example: ERR-OVH-01
 *               name:
 *                 type: string
 *                 example: Quá nhiệt động cơ chính
 *               category:
 *                 type: string
 *                 example: MECHANICAL
 *               description:
 *                 type: string
 *                 example: Nhiệt độ vỏ động cơ vượt ngưỡng 85°C trong thời gian dài
 *               recommendedAction:
 *                 type: string
 *                 example: Kiểm tra hệ thống làm mát, quạt tản nhiệt và dầu bôi trơn
 *     responses:
 *       201:
 *         description: Tạo mã lỗi thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ hoặc mã lỗi đã tồn tại
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN, MANAGER hoặc TECHNICIAN)
 */
failureCodeRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(createFailureCodeSchema),
    failureCodeController.create,
);
/**
 * @swagger
 * /api/failure-codes/{id}:
 *   patch:
 *     summary: Cập nhật thông tin mã lỗi thiết bị (Admin / Manager / Technician)
 *     tags: [FailureCodes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của mã lỗi
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               code:
 *                 type: string
 *                 example: ERR-OVH-01
 *               name:
 *                 type: string
 *                 example: Quá nhiệt động cơ chính (Cập nhật)
 *               category:
 *                 type: string
 *                 example: MECHANICAL
 *               description:
 *                 type: string
 *                 example: Cập nhật mô tả nguyên nhân lỗi
 *               recommendedAction:
 *                 type: string
 *                 example: Cập nhật hướng dẫn xử lý
 *     responses:
 *       200:
 *         description: Cập nhật mã lỗi thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy mã lỗi
 */
failureCodeRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(updateFailureCodeSchema),
    failureCodeController.update,
);
/**
 * @swagger
 * /api/failure-codes/{id}:
 *   delete:
 *     summary: Xóa mã lỗi thiết bị (Admin / Manager / Technician)
 *     tags: [FailureCodes]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của mã lỗi cần xóa
 *     responses:
 *       200:
 *         description: Xóa mã lỗi thành công
 *       400:
 *         description: Không thể xóa mã lỗi đang được sử dụng trong Work Order
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy mã lỗi
 */
failureCodeRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(deleteFailureCodeSchema),
    failureCodeController.delete,
);

export default failureCodeRouter;
