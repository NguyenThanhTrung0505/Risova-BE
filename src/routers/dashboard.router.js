import express from "express";
import dashboardController from "../controllers/dashboard.controller.js";

const dashboardRouter = express.Router();

/**
 * @swagger
 * /api/dashboard/overview:
 *   get:
 *     summary: Lấy dữ liệu tổng quan Dashboard
 *     tags: [Dashboard]
 *     responses:
 *       200:
 *         description: Lấy dữ liệu tổng quan thành công
 *       401:
 *         description: Chưa đăng nhập
 *       500:
 *         description: Lỗi máy chủ nội bộ
 */
dashboardRouter.get("/overview", dashboardController.getOverview);
/**
 * @swagger
 * /api/dashboard/notifications:
 *   get:
 *     summary: Lấy danh sách thông báo của người dùng hiện tại
 *     tags: [Dashboard]
 *     parameters:
 *       - in: query
 *         name: isRead
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái đã đọc (true / false)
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
 *       401:
 *         description: Chưa đăng nhập
 */
dashboardRouter.get("/notifications", dashboardController.getNotifications);
/**
 * @swagger
 * /api/dashboard/notifications/{id}/read:
 *   patch:
 *     summary: Đánh dấu một thông báo là đã đọc
 *     tags: [Dashboard]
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
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thông báo
 */
dashboardRouter.patch(
    "/notifications/:id/read",
    dashboardController.markNotificationRead,
);

export default dashboardRouter;
