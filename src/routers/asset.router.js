import express from "express";
import { z } from "zod";
import assetController from "../controllers/asset.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import { PRIORITIES, ASSET_STATUSES } from "../common/constants/enums.js";

const assetRouter = express.Router();

const assetDetailSchema = z.object({
    manufacturer: z.string().trim().max(100).nullish(),
    model: z.string().trim().max(100).nullish(),
    serialNumber: z
        .string()
        .trim()
        .max(100)
        .nullish()
        .transform((v) => v || null),
    description: z.string().trim().max(2000).nullish(),
    purchaseDate: z.string().date().nullish(),
    purchasePrice: z.coerce.number().min(0).nullish(),
    imageUrl: z.string().trim().max(255).nullish(),
    documentUrl: z.string().trim().max(255).nullish(),
});

const assetSchema = z.object({
    assetCode: z.string().trim().min(1).max(50),
    name: z.string().min(2).max(150),
    locationId: z.coerce.number().int().positive(),
    parentAssetId: z.coerce.number().int().positive().nullish(),
    priority: z.enum(PRIORITIES),
    requiredSpecialtyId: z.coerce.number().int().positive(),
    status: z.enum(ASSET_STATUSES),
    currentMeter: z.coerce.number().min(0),
    meterUnit: z.string().trim().min(1).max(20),
    qrCodeUrl: z.string().trim().max(255),
    installedDate: z.string().date().nullish(),
    warrantyExpiry: z.string().date().nullish(),

    details: assetDetailSchema.nullish(),
});

const createAssetSchema = z.object({
    body: assetSchema.extend({
        assetCode: assetSchema.shape.assetCode.optional(),
        priority: assetSchema.shape.priority.default("MEDIUM"),
        status: assetSchema.shape.status.default("ACTIVE"),
        currentMeter: assetSchema.shape.currentMeter.default(0),
        meterUnit: assetSchema.shape.meterUnit.default("HOURS"),
        qrCodeUrl: assetSchema.shape.qrCodeUrl.optional(),
    }),
});

const updateAssetSchema = z.object({
    //cho cha và con đều được un
    params: z.object({ id: z.coerce.number().int().positive() }),
    body: assetSchema
        .omit({
            assetCode: true,
        })
        .partial()
        .extend({
            details: assetDetailSchema.partial().optional(),
        }),
});

const thresholdsSchema = z.object({
    body: z.object({
        metricType: z.string().trim().min(1).max(50),
        unit: z.string().trim().min(1).max(20),
        warningLimit: z.coerce.number(),
        dangerLimit: z.coerce.number(),
    }),
});
const thresholdUpdateSchema = z.object({
    body: z.object({
        metricType: z.string().trim().min(1).max(50).nullish(),
        unit: z.string().trim().min(1).max(20).nullish(),
        warningLimit: z.coerce.number().nullish(),
        dangerLimit: z.coerce.number().nullish(),
    }),
});

const thresholdsSchemaArr = z.object({
    body: z
        .array(
            z.object({
                metricType: z.string().trim().min(1).max(50),
                unit: z.string().trim().min(1).max(20),
                warningLimit: z.coerce.number(),
                dangerLimit: z.coerce.number(),
            }),
        )
        .max(20),
});

const bomSchema = z.object({
    body: z
        .array(
            z.object({
                partId: z.coerce.number().int(),
                standardQuantity: z.coerce.number().positive().default(1),
            }),
        )
        .max(200),
});

// // GET | asset
// assetRouter.get("/", assetController.getAll);
// assetRouter.get("/by-code/:assetCode", assetController.getAssetCode);
// assetRouter.get("/:id", assetController.getOne);

// // POST | asset
// assetRouter.post(
//     "/",
//     authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
//     validate(createAssetSchema),
//     assetController.create,
// );

// // PUT | asset
// assetRouter.patch(
//     "/:id",
//     authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
//     validate(updateAssetSchema),
//     assetController.update,
// );

// // thresholds
// assetRouter.get("/:id/thresholds", assetController.getThresholds);
// assetRouter.post(
//     "/:id/thresholds",
//     authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
//     validate(thresholdsSchema),
//     assetController.createThreshold,
// );
// assetRouter.patch(
//     "/:id/thresholds",
//     authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
//     validate(thresholdsSchemaArr),
//     assetController.setThresholds,
// );
// assetRouter.patch(
//     "/:id/thresholds/:thresholdId",
//     authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
//     validate(thresholdUpdateSchema),
//     assetController.updateThresholds,
// );
// assetRouter.delete(
//     "/:id/thresholds/:thresholdId",
//     authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
//     validate(thresholdsSchema),
//     assetController.deleteThresholds,
// );

// // bom
// assetRouter.get("/:id/bom", assetController.getBom);
// assetRouter.patch(
//     "/:id/bom",
//     authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
//     validate(bomSchema),
//     assetController.setBom,
// );
// GET | asset

/**
 * @swagger
 * /api/assets:
 *   get:
 *     summary: Lấy danh sách toàn bộ thiết bị (Assets)
 *     tags: [Assets]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Tìm kiếm theo mã hoặc tên thiết bị
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Lọc theo trạng thái thiết bị (ví dụ ACTIVE, INACTIVE, MAINTENANCE)
 *       - in: query
 *         name: locationId
 *         schema:
 *           type: integer
 *         description: Lọc theo ID vị trí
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
 *         description: Lấy danh sách thiết bị thành công
 *       401:
 *         description: Chưa đăng nhập
 *       500:
 *         description: Lỗi máy chủ nội bộ
 */
assetRouter.get("/", assetController.getAll);

/**
 * @swagger
 * /api/assets/by-code/{assetCode}:
 *   get:
 *     summary: Tra cứu thông tin thiết bị theo mã định danh (assetCode / QR Code)
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: assetCode
 *         required: true
 *         schema:
 *           type: string
 *         description: Mã thiết bị (ví dụ AST-001)
 *     responses:
 *       200:
 *         description: Lấy thông tin thiết bị thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thiết bị với mã này
 */
assetRouter.get("/by-code/:assetCode", assetController.getAssetCode);

/**
 * @swagger
 * /api/assets/{id}:
 *   get:
 *     summary: Lấy thông tin chi tiết của một thiết bị theo ID
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *     responses:
 *       200:
 *         description: Lấy chi tiết thiết bị thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thiết bị
 */
assetRouter.get("/:id", assetController.getOne);

// POST | asset

/**
 * @swagger
 * /api/assets:
 *   post:
 *     summary: Tạo mới thiết bị (Admin / Manager / Technician)
 *     tags: [Assets]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - locationId
 *               - requiredSpecialtyId
 *             properties:
 *               assetCode:
 *                 type: string
 *                 example: CNC-M01
 *               name:
 *                 type: string
 *                 example: Máy phay CNC 5 trục
 *               locationId:
 *                 type: integer
 *                 example: 1
 *               parentAssetId:
 *                 type: integer
 *                 nullable: true
 *                 example: null
 *               priority:
 *                 type: string
 *                 default: MEDIUM
 *                 example: HIGH
 *               requiredSpecialtyId:
 *                 type: integer
 *                 example: 1
 *               status:
 *                 type: string
 *                 default: ACTIVE
 *                 example: ACTIVE
 *               currentMeter:
 *                 type: number
 *                 default: 0
 *                 example: 120
 *               meterUnit:
 *                 type: string
 *                 default: HOURS
 *                 example: HOURS
 *               qrCodeUrl:
 *                 type: string
 *                 example: https://example.com/qr/cnc-m01.png
 *               installedDate:
 *                 type: string
 *                 format: date
 *                 nullable: true
 *                 example: "2026-01-15"
 *               warrantyExpiry:
 *                 type: string
 *                 format: date
 *                 nullable: true
 *                 example: "2028-01-15"
 *               details:
 *                 type: object
 *                 nullable: true
 *                 properties:
 *                   manufacturer:
 *                     type: string
 *                     example: DMG MORI
 *                   model:
 *                     type: string
 *                     example: DMU 50
 *                   serialNumber:
 *                     type: string
 *                     example: SN-2026-8899
 *                   description:
 *                     type: string
 *                     example: Máy gia công cơ khí chính xác xưởng A
 *                   purchaseDate:
 *                     type: string
 *                     format: date
 *                     example: "2026-01-10"
 *                   purchasePrice:
 *                     type: number
 *                     example: 1500000000
 *                   imageUrl:
 *                     type: string
 *                     example: https://example.com/images/dmu50.jpg
 *                   documentUrl:
 *                     type: string
 *                     example: https://example.com/docs/dmu50-manual.pdf
 *     responses:
 *       201:
 *         description: Tạo thiết bị thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ hoặc mã thiết bị đã tồn tại
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
assetRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(createAssetSchema),
    assetController.create,
);

// PUT | asset

/**
 * @swagger
 * /api/assets/{id}:
 *   patch:
 *     summary: Cập nhật thông tin thiết bị (Admin / Manager / Technician)
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Máy phay CNC 5 trục (Nâng cấp)
 *               locationId:
 *                 type: integer
 *                 example: 2
 *               parentAssetId:
 *                 type: integer
 *                 nullable: true
 *                 example: null
 *               priority:
 *                 type: string
 *                 example: CRITICAL
 *               requiredSpecialtyId:
 *                 type: integer
 *                 example: 1
 *               status:
 *                 type: string
 *                 example: MAINTENANCE
 *               currentMeter:
 *                 type: number
 *                 example: 350.5
 *               meterUnit:
 *                 type: string
 *                 example: HOURS
 *               qrCodeUrl:
 *                 type: string
 *               installedDate:
 *                 type: string
 *                 format: date
 *                 nullable: true
 *               warrantyExpiry:
 *                 type: string
 *                 format: date
 *                 nullable: true
 *               details:
 *                 type: object
 *                 properties:
 *                   manufacturer:
 *                     type: string
 *                   model:
 *                     type: string
 *                   serialNumber:
 *                     type: string
 *                   description:
 *                     type: string
 *                   purchaseDate:
 *                     type: string
 *                     format: date
 *                   purchasePrice:
 *                     type: number
 *                   imageUrl:
 *                     type: string
 *                   documentUrl:
 *                     type: string
 *     responses:
 *       200:
 *         description: Cập nhật thiết bị thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy thiết bị
 */
assetRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(updateAssetSchema),
    assetController.update,
);

// thresholds

/**
 * @swagger
 * /api/assets/{id}/thresholds:
 *   get:
 *     summary: Lấy danh sách ngưỡng cảnh báo cảm biến của thiết bị
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *     responses:
 *       200:
 *         description: Lấy danh sách ngưỡng cảnh báo thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thiết bị
 */
assetRouter.get("/:id/thresholds", assetController.getThresholds);

/**
 * @swagger
 * /api/assets/{id}/thresholds:
 *   post:
 *     summary: Thêm một ngưỡng cảnh báo mới cho thiết bị (Admin / Manager / Technician)
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - metricType
 *               - unit
 *               - warningLimit
 *               - dangerLimit
 *             properties:
 *               metricType:
 *                 type: string
 *                 example: TEMPERATURE
 *               unit:
 *                 type: string
 *                 example: °C
 *               warningLimit:
 *                 type: number
 *                 example: 75
 *               dangerLimit:
 *                 type: number
 *                 example: 90
 *     responses:
 *       201:
 *         description: Thêm ngưỡng cảnh báo thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
assetRouter.post(
    "/:id/thresholds",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(thresholdsSchema),
    assetController.createThreshold,
);

/**
 * @swagger
 * /api/assets/{id}/thresholds:
 *   patch:
 *     summary: Thiết lập / ghi đè hàng loạt danh sách ngưỡng cảnh báo của thiết bị
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required:
 *                 - metricType
 *                 - unit
 *                 - warningLimit
 *                 - dangerLimit
 *               properties:
 *                 metricType:
 *                   type: string
 *                   example: VIBRATION
 *                 unit:
 *                   type: string
 *                   example: mm/s
 *                 warningLimit:
 *                   type: number
 *                   example: 4.5
 *                 dangerLimit:
 *                   type: number
 *                   example: 7.1
 *     responses:
 *       200:
 *         description: Cập nhật danh sách ngưỡng cảnh báo thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
assetRouter.patch(
    "/:id/thresholds",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(thresholdsSchemaArr),
    assetController.setThresholds,
);

/**
 * @swagger
 * /api/assets/{id}/thresholds/{thresholdId}:
 *   patch:
 *     summary: Cập nhật một ngưỡng cảnh báo cụ thể của thiết bị
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *       - in: path
 *         name: thresholdId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của ngưỡng cảnh báo
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               metricType:
 *                 type: string
 *                 example: TEMPERATURE
 *               unit:
 *                 type: string
 *                 example: °C
 *               warningLimit:
 *                 type: number
 *                 example: 80
 *               dangerLimit:
 *                 type: number
 *                 example: 95
 *     responses:
 *       200:
 *         description: Cập nhật ngưỡng cảnh báo thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy ngưỡng cảnh báo
 */
assetRouter.patch(
    "/:id/thresholds/:thresholdId",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(thresholdUpdateSchema),
    assetController.updateThresholds,
);

/**
 * @swagger
 * /api/assets/{id}/thresholds/{thresholdId}:
 *   delete:
 *     summary: Xóa một ngưỡng cảnh báo khỏi thiết bị
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *       - in: path
 *         name: thresholdId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của ngưỡng cảnh báo cần xóa
 *     responses:
 *       200:
 *         description: Xóa ngưỡng cảnh báo thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy ngưỡng cảnh báo
 */
assetRouter.delete(
    "/:id/thresholds/:thresholdId",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(thresholdsSchema),
    assetController.deleteThresholds,
);

// bom

/**
 * @swagger
 * /api/assets/{id}/bom:
 *   get:
 *     summary: Lấy danh sách vật tư / phụ tùng định mức (BOM) của thiết bị
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *     responses:
 *       200:
 *         description: Lấy danh sách BOM thành công
 *       401:
 *         description: Chưa đăng nhập
 *       404:
 *         description: Không tìm thấy thiết bị
 */
assetRouter.get("/:id/bom", assetController.getBom);

/**
 * @swagger
 * /api/assets/{id}/bom:
 *   patch:
 *     summary: Cập nhật danh sách vật tư định mức (BOM) cho thiết bị
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của thiết bị
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required:
 *                 - partId
 *               properties:
 *                 partId:
 *                   type: integer
 *                   example: 1
 *                 standardQuantity:
 *                   type: number
 *                   default: 1
 *                   example: 2
 *     responses:
 *       200:
 *         description: Cập nhật BOM thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy thiết bị
 */
assetRouter.patch(
    "/:id/bom",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(bomSchema),
    assetController.setBom,
);
export default assetRouter;
