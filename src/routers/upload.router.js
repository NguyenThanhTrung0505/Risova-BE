import express from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { responseSuccess } from "../common/helpers/response.helper.js";
import { AppError } from "../common/helpers/error.helper.js";

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // Giới hạn 5MB
});

// Chỉ cho phép ảnh và PDF
const ALLOWED_MIME = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
];

const uploadToCloudinary = (buffer) =>
    new Promise((resolve, reject) => {
        // upload_stream: không nhân đôi bộ nhớ bằng base64 như trước
        const stream = cloudinary.uploader.upload_stream(
            { folder: "risova-cmms", resource_type: "auto" },
            (err, result) => (err ? reject(err) : resolve(result)),
        );
        stream.end(buffer);
    });

const uploadRouter = express.Router();
/**
 * @swagger
 * /api/uploads:
 *   post:
 *     summary: Tải lên tệp tin (Ảnh JPEG, PNG, WEBP, GIF hoặc PDF) lên Cloudinary
 *     tags: [Upload]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Chọn file ảnh (JPEG, PNG, WEBP, GIF) hoặc tài liệu PDF
 *     responses:
 *       201:
 *         description: Tải file lên thành công
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: success
 *                 statusCode:
 *                   type: integer
 *                   example: 201
 *                 message:
 *                   type: string
 *                   example: Tải file lên thành công
 *                 data:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/image/upload/v1/risova-cmms/sample.jpg
 *                     publicId:
 *                       type: string
 *                       example: risova-cmms/sample
 *       400:
 *         description: Chưa chọn file tải lên hoặc định dạng file không được hỗ trợ
 *       401:
 *         description: Chưa đăng nhập
 *       500:
 *         description: Lỗi trong quá trình tải file lên Cloudinary
 */
uploadRouter.post("/", upload.single("file"), async (req, res, next) => {
    try {
        if (!req.file) throw new AppError("Vui lòng chọn file tải lên", 400);
        if (!ALLOWED_MIME.includes(req.file.mimetype)) {
            throw new AppError(
                "Chỉ cho phép tải lên ảnh (JPEG, PNG, WEBP, GIF) hoặc PDF",
                400,
            );
        }

        const b64 = Buffer.from(req.file.buffer).toString("base64");
        const dataURI = `data:${req.file.mimetype};base64,${b64}`;
        let result;
        try {
            result = await cloudinary.uploader.upload(dataURI, {
                folder: "risova-cmms",
                resource_type: "auto",
            });
        } catch (err) {
            throw new AppError(
                "Không tải được file lên máy chủ lưu trữ, vui lòng thử lại",
                502,
            );
        }
        const resData = responseSuccess(
            { url: result.secure_url, publicId: result.public_id },
            "Tải file lên thành công",
            201,
        );
        res.status(resData.statusCode).json(resData);
    } catch (error) {
        next(error);
    }
});

export default uploadRouter;
