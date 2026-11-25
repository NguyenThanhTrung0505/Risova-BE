import express from "express";
import { z } from "zod";
import reportController from "../controllers/report.controller.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";

const dateLike = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải có định dạng YYYY-MM-DD");

const reportQuerySchema = z.object({
    query: z.object({
        from: dateLike.optional(),
        to: dateLike.optional(),
    }),
});

const groupBySchema = z.object({
    query: z.object({
        from: dateLike,
        to: dateLike,
    }),
});

const reportRouter = express.Router();
// Báo cáo tổng quan: ADMIN, MANAGER
/**
 * @swagger
 * /api/reports/overview:
 *   get:
 *     summary: Lấy báo cáo tổng quan bảo trì, chi phí, downtime, tồn kho và hiệu suất (Admin / Manager)
 *     tags: [Reports]
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *           example: "2026-11-01"
 *         description: Ngày bắt đầu thống kê (YYYY-MM-DD, mặc định đầu tháng hiện tại)
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *           example: "2026-11-26"
 *         description: Ngày kết thúc thống kê (YYYY-MM-DD, mặc định thời điểm hiện tại)
 *     responses:
 *       200:
 *         description: Lấy dữ liệu báo cáo tổng quan thành công
 *       400:
 *         description: Khoảng thời gian không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 */
reportRouter.get(
    "/overview",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(reportQuerySchema),
    reportController.overview,
);

// Thống kê theo một nhóm dữ liệu
/**
 * @swagger
 * /api/reports/group-by/{column}:
 *   get:
 *     summary: Thống kê phân nhóm Work Order theo trạng thái, loại bảo trì hoặc mức độ ưu tiên (Admin / Manager)
 *     tags: [Reports]
 *     parameters:
 *       - in: path
 *         name: column
 *         required: true
 *         schema:
 *           type: string
 *           enum: [status, type, priority]
 *         description: Tiêu chí phân nhóm (status, type hoặc priority)
 *       - in: query
 *         name: from
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *           example: "2026-11-01"
 *         description: Ngày bắt đầu thống kê (YYYY-MM-DD)
 *       - in: query
 *         name: to
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *           example: "2026-11-26"
 *         description: Ngày kết thúc thống kê (YYYY-MM-DD)
 *     responses:
 *       200:
 *         description: Lấy dữ liệu thống kê phân nhóm thành công
 *       400:
 *         description: Loại thống kê hoặc khoảng thời gian không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 */
reportRouter.get(
    "/group-by/:column",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(groupBySchema),
    reportController.groupBy,
);

export default reportRouter;
