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

export default dashboardRouter;
