import express from "express";
import { z } from "zod";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import specialtiesController from "../controllers/specialties.controller.js";

const specialtiesRouter = express.Router();

const specialtySchema = z.object({
    name: z.string().trim().min(1).max(100),
});

export const createSpecialtySchema = z.object({
    body: specialtySchema,
});

export const updateSpecialtySchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
    body: specialtySchema,
});
const deleteSpecialtySchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
});

// mn
/**
 * @swagger
 * /api/specialties:
 *   get:
 *     summary: Lấy danh sách toàn bộ chuyên môn kỹ thuật
 *     tags: [Specialties]
 *     responses:
 *       200:
 *         description: Lấy danh sách chuyên môn thành công
 *       401:
 *         description: Chưa đăng nhập
 */
specialtiesRouter.get("/", specialtiesController.getAll);
/**
 * @swagger
 * /api/specialties:
 *   post:
 *     summary: Tạo mới chuyên môn kỹ thuật (Admin / Manager)
 *     tags: [Specialties]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               code:
 *                 type: string
 *                 example: ELEC
 *               name:
 *                 type: string
 *                 example: Kỹ thuật Điện công nghiệp
 *               description:
 *                 type: string
 *                 example: Chuyên trách hệ thống điện động lực và tủ điều khiển PLC
 *     responses:
 *       201:
 *         description: Tạo chuyên môn thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ hoặc chuyên môn đã tồn tại
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 */
specialtiesRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(createSpecialtySchema),
    specialtiesController.createSpecialties,
);
/**
 * @swagger
 * /api/specialties/{id}:
 *   patch:
 *     summary: Cập nhật thông tin chuyên môn kỹ thuật (Admin / Manager)
 *     tags: [Specialties]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của chuyên môn
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               code:
 *                 type: string
 *                 example: ELEC-01
 *               name:
 *                 type: string
 *                 example: Kỹ thuật Điện & Tự động hóa
 *               description:
 *                 type: string
 *                 example: Cập nhật mô tả chuyên môn
 *     responses:
 *       200:
 *         description: Cập nhật chuyên môn thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy chuyên môn
 */
specialtiesRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(updateSpecialtySchema),
    specialtiesController.updateSpecialties,
);
/**
 * @swagger
 * /api/specialties/{id}:
 *   delete:
 *     summary: Xóa chuyên môn kỹ thuật (Admin / Manager)
 *     tags: [Specialties]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của chuyên môn cần xóa
 *     responses:
 *       200:
 *         description: Xóa chuyên môn thành công
 *       400:
 *         description: Không thể xóa chuyên môn đang được gán cho thiết bị hoặc kỹ thuật viên
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy chuyên môn
 */
specialtiesRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(deleteSpecialtySchema),
    specialtiesController.deleteSpecialties,
);

export default specialtiesRouter;
