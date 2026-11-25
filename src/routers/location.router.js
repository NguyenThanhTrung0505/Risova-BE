import express from "express";
import { z } from "zod";
import locationController from "../controllers/location.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import { LOCATION_TYPES } from "../common/constants/enums.js";

const locationRouter = express.Router();

const createLocationSchema = z.object({
    body: z.object({
        code: z.string().min(2).max(30),
        name: z.string().min(2).max(100),
        locationType: z.enum(LOCATION_TYPES),
        parentId: z.number().int().positive().nullable().optional(),
        description: z.string().optional(),
    }),
});

const updateLocationSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive() }),
    body: z.object({
        name: z.string().min(2).max(100).nullable().optional(),
        locationType: z.enum(LOCATION_TYPES).nullable().optional(),
        parentId: z.number().int().positive().nullable().optional(),
        description: z.string().nullable().optional(),
        isActive: z.boolean().nullable().optional(),
    }),
});
const deleteLocationSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive() }),
});

/**
 * @swagger
 * /api/locations:
 *   get:
 *     summary: Lấy danh sách vị trí / khu vực (dạng danh sách phẳng)
 *     tags: [Locations]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Tìm kiếm theo tên hoặc mã vị trí
 *       - in: query
 *         name: parentId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID vị trí cha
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
 *         description: Lấy danh sách vị trí thành công
 *       401:
 *         description: Chưa đăng nhập
 */
locationRouter.get("/", locationController.getList);
/**
 * @swagger
 * /api/locations/tree:
 *   get:
 *     summary: Lấy sơ đồ cây phân cấp vị trí / khu vực
 *     tags: [Locations]
 *     responses:
 *       200:
 *         description: Lấy cây phân cấp vị trí thành công
 *       401:
 *         description: Chưa đăng nhập
 */
locationRouter.get("/tree", locationController.getTree);
/**
 * @swagger
 * /api/locations/{id}:
 *   get:
 *     summary: Lấy thông tin chi tiết một vị trí theo ID
 *     tags: [Locations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của vị trí
 *     responses:
 *       200:
 *         description: Lấy chi tiết vị trí thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy vị trí
 */
locationRouter.get("/:id", locationController.getById);
/**
 * @swagger
 * /api/locations:
 *   post:
 *     summary: Tạo mới vị trí / khu vực (Admin / Manager / Technician)
 *     tags: [Locations]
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
 *                 example: FAC-A-L1
 *               name:
 *                 type: string
 *                 example: Xưởng A - Dây chuyền 1
 *               parentId:
 *                 type: integer
 *                 nullable: true
 *                 example: 1
 *               description:
 *                 type: string
 *                 example: Khu vực lắp ráp cơ khí chính xác
 *     responses:
 *       201:
 *         description: Tạo vị trí thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ hoặc mã vị trí đã tồn tại
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN, MANAGER hoặc TECHNICIAN)
 */
locationRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(createLocationSchema),
    locationController.create,
);
/**
 * @swagger
 * /api/locations/{id}:
 *   patch:
 *     summary: Cập nhật thông tin vị trí / khu vực (Admin / Manager / Technician)
 *     tags: [Locations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của vị trí
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               code:
 *                 type: string
 *                 example: FAC-A-L1-NEW
 *               name:
 *                 type: string
 *                 example: Xưởng A - Dây chuyền 1 (Mở rộng)
 *               parentId:
 *                 type: integer
 *                 nullable: true
 *                 example: 1
 *               description:
 *                 type: string
 *                 example: Cập nhật mô tả khu vực
 *     responses:
 *       200:
 *         description: Cập nhật vị trí thành công
 *       400:
 *         description: Dữ liệu không hợp lệ (ví dụ chọn chính nó làm vị trí cha)
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy vị trí
 */
locationRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(updateLocationSchema),
    locationController.update,
);
/**
 * @swagger
 * /api/locations/{id}:
 *   delete:
 *     summary: Xóa vị trí / khu vực (Admin / Manager)
 *     tags: [Locations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của vị trí cần xóa
 *     responses:
 *       200:
 *         description: Xóa vị trí thành công
 *       400:
 *         description: Không thể xóa vị trí đang có vị trí con hoặc thiết bị trực thuộc
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 *       404:
 *         description: Không tìm thấy vị trí
 */
locationRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(deleteLocationSchema),
    locationController.delete,
);

export default locationRouter;
