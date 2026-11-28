import express from "express";
import { z } from "zod";
import scheduleController from "../controllers/schedule.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import { SCHEDULE_TYPES } from "../common/constants/enums.js";

const scheduleRouter = express.Router();

const createScheduleSchema = z.object({
    body: z
        .object({
            assetId: z.number().int().positive(),
            title: z.string().min(3).max(150),
            scheduleType: z.enum(SCHEDULE_TYPES),
            assignedSpecialtyId: z.number().int().positive().optional(),
            frequencyDays: z.number().int().positive().optional(),
            nextDueDate: z.string().optional(),
            generateLeadDays: z.number().int().nonnegative().default(7),
            meterInterval: z.number().positive().optional(),
            generateLeadMeter: z.number().nonnegative().optional(),
            estimatedDurationHours: z.number().positive().default(2),
            parts: z
                .array(
                    z.object({
                        partId: z.number().int().positive(),
                        quantity: z.number().positive(),
                    }),
                )
                .optional(),
        })
        .superRefine((d, ctx) => {
            // Khớp CHECK constraint của bảng maintenance_schedules (tránh lỗi 23514 khó hiểu / lịch không bao giờ kích hoạt)
            const needDays =
                d.scheduleType === "TIME_BASED" || d.scheduleType === "HYBRID";
            const needMeter =
                d.scheduleType === "METER_BASED" || d.scheduleType === "HYBRID";
            if (needDays && !d.frequencyDays)
                ctx.addIssue({
                    code: "custom",
                    path: ["frequencyDays"],
                    message: `${d.scheduleType} cần frequencyDays`,
                });
            if (needMeter && !d.meterInterval)
                ctx.addIssue({
                    code: "custom",
                    path: ["meterInterval"],
                    message: `${d.scheduleType} cần meterInterval`,
                });
            if (d.nextDueDate && Number.isNaN(Date.parse(d.nextDueDate)))
                ctx.addIssue({
                    code: "custom",
                    path: ["nextDueDate"],
                    message: "nextDueDate không hợp lệ",
                });
        }),
});

/**
 * @swagger
 * /api/schedules:
 *   get:
 *     summary: Lấy danh sách lịch bảo trì định kỳ (Preventive Maintenance Schedules)
 *     tags: [Schedules]
 *     parameters:
 *       - in: query
 *         name: assetId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID thiết bị
 *       - in: query
 *         name: triggerType
 *         schema:
 *           type: string
 *         description: Lọc theo loại kích hoạt (TIME_BASED, METER_BASED, CONDITION_BASED)
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Lọc theo trạng thái kích hoạt của lịch bảo trì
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
 *         description: Lấy danh sách lịch bảo trì thành công
 *       401:
 *         description: Chưa đăng nhập
 */
scheduleRouter.get("/", scheduleController.getAll);
/**
 * @swagger
 * /api/schedules:
 *   post:
 *     summary: Tạo mới kế hoạch / lịch bảo trì định kỳ (Admin / Manager)
 *     tags: [Schedules]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - assetId
 *               - triggerType
 *             properties:
 *               name:
 *                 type: string
 *                 example: Bảo dưỡng định kỳ hệ thống thủy lực 500 giờ
 *               description:
 *                 type: string
 *                 example: Thay dầu thủy lực, lọc hồi và kiểm tra áp suất bơm
 *               assetId:
 *                 type: integer
 *                 example: 1
 *               triggerType:
 *                 type: string
 *                 example: TIME_BASED
 *               intervalDays:
 *                 type: integer
 *                 nullable: true
 *                 example: 30
 *               intervalMeter:
 *                 type: number
 *                 nullable: true
 *                 example: 500
 *               nextDueDate:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *                 example: "2026-12-26T08:00:00Z"
 *               nextDueMeter:
 *                 type: number
 *                 nullable: true
 *                 example: 1000
 *               priority:
 *                 type: string
 *                 default: MEDIUM
 *                 example: MEDIUM
 *               assignedToId:
 *                 type: integer
 *                 nullable: true
 *                 example: 3
 *               checklists:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     taskName:
 *                       type: string
 *                       example: Xả dầu cũ và vệ sinh đáy bể dầu
 *     responses:
 *       201:
 *         description: Tạo lịch bảo trì định kỳ thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 */
scheduleRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(createScheduleSchema),
    scheduleController.create,
);
/**
 * @swagger
 * /api/schedules/trigger-due:
 *   post:
 *     summary: Quét và kích hoạt tạo Work Order thủ công cho các lịch bảo trì đã đến hạn (Admin / Manager)
 *     tags: [Schedules]
 *     responses:
 *       200:
 *         description: Đã quét và sinh Work Order cho các lịch bảo trì đến hạn thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 */
scheduleRouter.post(
    "/trigger-due",
    authorizeRoles("ADMIN", "MANAGER"),
    scheduleController.triggerGenerate,
);

export default scheduleRouter;
