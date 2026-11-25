import express from "express";
import notificationController from "../controllers/notification.controller.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import { z } from "zod";

export const notificationQuerySchema = z.object({
    query: z
        .object({
            page: z.coerce.number().int().min(1).default(1),
            limit: z.coerce.number().int().min(1).max(100).default(20),
            type: z.string().max(50).optional(),
            isRead: z
                .enum(["true", "false"])
                .transform((value) => value === "true")
                .optional(),
            from: z.coerce.date().optional(),
            to: z.coerce.date().optional(),
        })
        .refine((data) => !data.from || !data.to || data.from <= data.to, {
            message: "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc",
            path: ["from"],
        }),
});

export const notificationIdSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
});

const notificationRouter = express.Router();

// GET /api/notifications
/**
 * @swagger
 * /api/notifications:
 *   get:
 *     summary: Lấy danh sách thông báo của người dùng hiện tại
 *     tags: [Notifications]
 *     parameters:
 *       - in: query
 *         name: isRead
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái đã đọc (true / false)
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *         description: Lọc theo loại thông báo (ví dụ WORK_ORDER, ALERT, SCHEDULE)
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
 *         description: Lấy danh sách thông báo thành công
 *       400:
 *         description: Tham số truy vấn không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 */
notificationRouter.get(
    "/",
    validate(notificationQuerySchema),
    notificationController.findAll,
);

// GET /api/notifications/unread-count
/**
 * @swagger
 * /api/notifications/unread-count:
 *   get:
 *     summary: Đếm số lượng thông báo chưa đọc của người dùng hiện tại
 *     tags: [Notifications]
 *     responses:
 *       200:
 *         description: Lấy số lượng thông báo chưa đọc thành công
 *       401:
 *         description: Chưa đăng nhập
 */
notificationRouter.get("/unread-count", notificationController.countUnread);

// PATCH /api/notifications/read-all
/**
 * @swagger
 * /api/notifications/read-all:
 *   patch:
 *     summary: Đánh dấu tất cả thông báo là đã đọc
 *     tags: [Notifications]
 *     responses:
 *       200:
 *         description: Đã đánh dấu tất cả thông báo là đã đọc
 *       401:
 *         description: Chưa đăng nhập
 */
notificationRouter.patch("/read-all", notificationController.markAllRead);

// PATCH /api/notifications/:id/read
/**
 * @swagger
 * /api/notifications/{id}/read:
 *   patch:
 *     summary: Đánh dấu một thông báo cụ thể là đã đọc
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thông báo
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái thông báo thành công
 *       400:
 *         description: ID thông báo không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thông báo
 */
notificationRouter.patch(
    "/:id/read",
    validate(notificationIdSchema),
    notificationController.markRead,
);

// DELETE /api/notifications/:id
/**
 * @swagger
 * /api/notifications/{id}:
 *   delete:
 *     summary: Xóa một thông báo
 *     tags: [Notifications]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thông báo cần xóa
 *     responses:
 *       200:
 *         description: Xóa thông báo thành công
 *       400:
 *         description: ID thông báo không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thông báo
 */
notificationRouter.delete(
    "/:id",
    validate(notificationIdSchema),
    notificationController.delete,
);

export default notificationRouter;
