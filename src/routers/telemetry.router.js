import express from "express";
import { z } from "zod";
import telemetryController from "../controllers/telemetry.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import {
    ALERT_STATUSES,
    TELEMETRY_SOURCES,
} from "../common/constants/enums.js";
import { deviceAuth } from "../common/middlewares/deviceAuth.middleware.js";

const telemetryRouter = express.Router();
export const iotDeviceRouter = express.Router();

const ingestSchema = z.object({
    body: z.object({
        assetId: z.number().int().positive(),
        metricType: z.string().min(1).max(50),
        unit: z.string().min(1).max(20),
        value: z.number(),
        source: z.enum(TELEMETRY_SOURCES).default("IOT_SENSOR"),
    }),
});

const deviceIngestSchema = z.object({
    body: z.object({
        assetCode: z.string().min(1).max(50),
        metricType: z.string().min(1).max(50),
        unit: z.string().min(1).max(20),
        value: z.number(),
    }),
});

// const thresholdSchema = z.object({
//     params: z.object({ assetId: z.coerce.number().int().positive() }),
//     body: z.object({
//         metricType: z.string().min(1).max(50),
//         unit: z.string().min(1).max(20),
//         warningLimit: z.number(),
//         dangerLimit: z.number(),
//     }),
// });

const alertStatusSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive() }),
    body: z.object({
        status: z.enum(ALERT_STATUSES),
    }),
});
/**
 * @swagger
 * /api/telemetry/logs:
 *   post:
 *     summary: Tạo dữ liệu đo lường (telemetry log) thủ công
 *     tags: [Telemetry]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - assetId
 *               - metricType
 *               - value
 *             properties:
 *               assetId:
 *                 type: integer
 *                 example: 1
 *               metricType:
 *                 type: string
 *                 example: TEMPERATURE
 *               value:
 *                 type: number
 *                 example: 78.5
 *               unit:
 *                 type: string
 *                 example: °C
 *               recordedAt:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-11-26T00:00:00Z"
 *     responses:
 *       201:
 *         description: Tạo log thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN, MANAGER hoặc TECHNICIAN)
 */
telemetryRouter.post(
    //tạo dữ liệu tay
    "/logs",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(ingestSchema),
    telemetryController.create,
);
/**
 * @swagger
 * /api/telemetry/assets/{assetId}/logs:
 *   get:
 *     summary: Lấy danh sách lịch sử telemetry log của một thiết bị
 *     tags: [Telemetry]
 *     parameters:
 *       - in: path
 *         name: assetId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị (Asset)
 *       - in: query
 *         name: metricType
 *         schema:
 *           type: string
 *         description: Lọc theo loại chỉ số đo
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
 *         description: Lấy danh sách log thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thiết bị
 */
telemetryRouter.get(
    "/assets/:assetId/logs",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN", "STAFF"),
    telemetryController.getLogs,
);
/**
 * @swagger
 * /api/telemetry/alerts:
 *   get:
 *     summary: Lấy danh sách cảnh báo vượt ngưỡng (Telemetry Alerts)
 *     tags: [Telemetry]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Lọc theo trạng thái cảnh báo (ví dụ OPEN, ACKNOWLEDGED, RESOLVED)
 *       - in: query
 *         name: assetId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID thiết bị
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
 *         description: Lấy danh sách cảnh báo thành công
 *       401:
 *         description: Chưa đăng nhập
 */
telemetryRouter.get(
    "/alerts",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN", "STAFF"),
    telemetryController.getAlerts,
);
/**
 * @swagger
 * /api/telemetry/alerts/{id}:
 *   patch:
 *     summary: Cập nhật trạng thái cảnh báo
 *     tags: [Telemetry]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của cảnh báo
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
 *                 example: RESOLVED
 *               note:
 *                 type: string
 *                 example: Đã kiểm tra và bảo trì xong cảm biến nhiệt
 *     responses:
 *       200:
 *         description: Cập nhật trạng thái cảnh báo thành công
 *       400:
 *         description: Trạng thái không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy cảnh báo
 */
telemetryRouter.patch(
    "/alerts/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(alertStatusSchema),
    telemetryController.updateAlert,
);
/**
 * @swagger
 * /api/iot/ingest:
 *   post:
 *     summary: Nhận dữ liệu đo lường đẩy tự động từ thiết bị IoT
 *     tags: [IoT]
 *     security: []
 *     parameters:
 *       - in: header
 *         name: x-device-token
 *         required: true
 *         schema:
 *           type: string
 *         description: API Key / Token xác thực của thiết bị IoT (middleware deviceAuth)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - assetCode
 *               - metricType
 *               - value
 *             properties:
 *               assetCode:
 *                 type: string
 *                 example: CNC-01
 *               metricType:
 *                 type: string
 *                 example: VIBRATION
 *               value:
 *                 type: number
 *                 example: 4.2
 *               unit:
 *                 type: string
 *                 example: mm/s
 *     responses:
 *       201:
 *         description: Tiếp nhận dữ liệu IoT thành công
 *       400:
 *         description: Dữ liệu không hợp lệ
 *       401:
 *         description: Device token không hợp lệ hoặc bị thiếu
 */
iotDeviceRouter.post(
    "/ingest",
    deviceAuth,
    validate(deviceIngestSchema),
    telemetryController.deviceIngest,
);

export default telemetryRouter;
