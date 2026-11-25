import express from "express";
import { z } from "zod";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import workShiftController from "../controllers/workShift.controller.js";

const workShiftRouter = express.Router();

const workShiftSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(1, "Tên ca làm việc không được để trống")
            .max(50, "Tên ca làm việc tối đa 50 ký tự"),

        startTime: z
            .string()
            .regex(
                /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
                "Giờ bắt đầu không hợp lệ (HH:mm hoặc HH:mm:ss)",
            ),

        endTime: z
            .string()
            .regex(
                /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
                "Giờ kết thúc không hợp lệ (HH:mm hoặc HH:mm:ss)",
            ),
    })
    .refine((data) => data.startTime !== data.endTime, {
        message: "Giờ bắt đầu và kết thúc không được trùng nhau",
        path: ["endTime"],
    });

export const createWorkShiftSchema = z.object({
    body: workShiftSchema,
});

export const updateWorkShiftSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
    body: workShiftSchema,
});
export const paramsWorkShiftSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
});

export const addUserWorkShiftSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),

    body: z.object({
        userId: z.coerce.number().int().positive(),
        workDate: z.string().date("Ngày làm việc không hợp lệ"),
    }),
});

export const params2WorkShiftSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
        userId: z.coerce.number().int().positive(),
    }),
});

/**
 * @swagger
 * /api/work-shifts:
 *   get:
 *     summary: Lấy danh sách toàn bộ ca làm việc
 *     tags: [WorkShifts]
 *     responses:
 *       200:
 *         description: Lấy danh sách ca làm việc thành công
 *       401:
 *         description: Chưa đăng nhập
 */
workShiftRouter.get("/", workShiftController.getAll);
/**
 * @swagger
 * /api/work-shifts:
 *   post:
 *     summary: Tạo mới ca làm việc (Admin / Manager)
 *     tags: [WorkShifts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - startTime
 *               - endTime
 *             properties:
 *               name:
 *                 type: string
 *                 example: Ca Sáng
 *               startTime:
 *                 type: string
 *                 example: "07:30"
 *               endTime:
 *                 type: string
 *                 example: "16:30"
 *               description:
 *                 type: string
 *                 example: Ca hành chính ban ngày
 *     responses:
 *       201:
 *         description: Tạo ca làm việc thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 */
workShiftRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(createWorkShiftSchema),
    workShiftController.createWorkShift,
);
/**
 * @swagger
 * /api/work-shifts/{id}:
 *   patch:
 *     summary: Cập nhật thông tin ca làm việc (Admin / Manager)
 *     tags: [WorkShifts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của ca làm việc
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Ca Sáng (Điều chỉnh)
 *               startTime:
 *                 type: string
 *                 example: "08:00"
 *               endTime:
 *                 type: string
 *                 example: "17:00"
 *               description:
 *                 type: string
 *                 example: Cập nhật khung giờ ca làm việc
 *     responses:
 *       200:
 *         description: Cập nhật ca làm việc thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy ca làm việc
 */
workShiftRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(updateWorkShiftSchema),
    workShiftController.updateWorkShift,
);
/**
 * @swagger
 * /api/work-shifts/{id}:
 *   delete:
 *     summary: Xóa ca làm việc (Admin / Manager)
 *     tags: [WorkShifts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của ca làm việc cần xóa
 *     responses:
 *       200:
 *         description: Xóa ca làm việc thành công
 *       400:
 *         description: Không thể xóa ca làm việc đang có nhân viên trực
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy ca làm việc
 */
workShiftRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(paramsWorkShiftSchema),
    workShiftController.deleteWorkShift,
);
/**
 * @swagger
 * /api/work-shifts/{id}/members:
 *   get:
 *     summary: Lấy danh sách nhân viên thuộc ca làm việc (Admin / Manager)
 *     tags: [WorkShifts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của ca làm việc
 *     responses:
 *       200:
 *         description: Lấy danh sách thành viên trong ca thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy ca làm việc
 */
workShiftRouter.get(
    "/:id/members",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(paramsWorkShiftSchema),
    workShiftController.getUserWorkShift,
);
/**
 * @swagger
 * /api/work-shifts/{id}/members:
 *   post:
 *     summary: Thêm nhân viên vào ca làm việc (Admin / Manager)
 *     tags: [WorkShifts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của ca làm việc
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 2
 *               workDate:
 *                 type: string
 *                 format: date
 *                 example: "2026-11-26"
 *     responses:
 *       201:
 *         description: Thêm nhân viên vào ca thành công
 *       400:
 *         description: Dữ liệu không hợp lệ hoặc nhân viên đã có trong ca này
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy ca làm việc hoặc nhân viên
 */
workShiftRouter.post(
    "/:id/members",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(addUserWorkShiftSchema),
    workShiftController.addUserWorkShift,
);
/**
 * @swagger
 * /api/work-shifts/{id}/members/{userId}:
 *   delete:
 *     summary: Xóa nhân viên khỏi ca làm việc (Admin / Manager)
 *     tags: [WorkShifts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của ca làm việc
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của nhân viên cần gỡ khỏi ca
 *     responses:
 *       200:
 *         description: Gỡ nhân viên khỏi ca thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy ca làm việc hoặc nhân viên trong ca
 */
workShiftRouter.delete(
    "/:id/members/:userId",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(params2WorkShiftSchema),
    workShiftController.deleteUserWorkShift,
);

export default workShiftRouter;
