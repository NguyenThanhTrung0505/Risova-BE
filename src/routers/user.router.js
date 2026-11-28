import express from "express";
import { z } from "zod";
import userController from "../controllers/user.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";
import { USER_ROLES } from "../common/constants/enums.js";

const userRouter = express.Router();

const userSpecialtySchema = z.object({
    specialtyId: z.coerce.number().int().positive(),
    skillLevel: z.coerce.number().int().min(1).max(5).default(1),
});

const specialtySchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
    body: userSpecialtySchema,
});

const updateUserSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
    body: z.object({
        employeeCode: z.string().trim().min(1).max(100).optional(),
        fullName: z.string().trim().min(1).max(100).optional(),
        email: z
            .string()
            .email("Email không hợp lệ")
            .max(100, "Email không được vượt quá 100 ký tự")
            .transform((val) => val.toLowerCase())
            .optional(),
        phone: z.string().trim().max(20).nullish(),
        role: z.enum(USER_ROLES).optional(),
        isAvailable: z.boolean().optional(),
        specialties: z.array(userSpecialtySchema).max(20).optional(),
    }),
});

const registerSchema = z.object({
    body: z.object({
        employeeCode: z.string().trim().min(1).max(30),
        fullName: z.string().trim().min(1).max(100),
        email: z
            .string()
            .email("Email không hợp lệ")
            .max(100, "Email không được vượt quá 100 ký tự")
            .transform((val) => val.toLowerCase()),
        password: z.string().min(6, "Mật khẩu tối thiểu 6 ký tự").max(72),
        phone: z.string().trim().max(20).nullish(),
        role: z.enum(USER_ROLES),
        isAvailable: z.boolean().default(true),
        specialties: z.array(userSpecialtySchema).max(20).optional(),
    }),
});

const idParamSchema = z.object({
    params: z.object({ id: z.coerce.number().int().positive() }),
});

const updateMyUserSchema = z.object({
    body: z.object({
        fullName: z.string().trim().min(1).max(100).optional(),
        email: z.string().trim().min(1).max(100).optional(),
        phone: z.string().trim().max(20).nullish(),
    }),
});

const shiftSchema = z.object({
    body: z.object({
        userId: z.coerce.number().int().positive(),
        shiftId: z.coerce.number().int().positive(),
        workDate: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/, "Định dạng YYYY-MM-DD"),
    }),
});

const changePasswordSchema = z.object({
    body: z
        .object({
            oldPassword: z.string().min(1).max(72),
            newPassword: z
                .string()
                .min(6, "Mật khẩu mới tối thiểu 6 ký tự")
                .max(72),
        })
        .refine((d) => d.oldPassword !== d.newPassword, {
            message: "Mật khẩu mới phải khác mật khẩu cũ",
            path: ["newPassword"],
        }),
});

const removeSpecialtySchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
        specialtyId: z.coerce.number().int().positive(),
    }),
});

// lấy thông tin cá nhân và cập nhật, đổi pass dành cho tất cả
/**
 * @swagger
 * /api/users/me:
 *   get:
 *     summary: Lấy thông tin cá nhân của người dùng hiện tại
 *     tags: [Users]
 *     responses:
 *       200:
 *         description: Lấy thông tin cá nhân thành công
 *       401:
 *         description: Chưa đăng nhập
 */
userRouter.get("/me", userController.getMe);
/**
 * @swagger
 * /api/users/directory:
 *   get:
 *     summary: Lấy danh bạ nhân viên (tên, vai trò, chuyên môn cơ bản)
 *     tags: [Users]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Tìm kiếm theo tên hoặc email
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *         description: Lọc theo vai trò
 *     responses:
 *       200:
 *         description: Lấy danh bạ thành công
 *       401:
 *         description: Chưa đăng nhập
 */
userRouter.get("/directory", userController.getMeDirectory);
/**
 * @swagger
 * /api/users/me:
 *   patch:
 *     summary: Cập nhật thông tin cá nhân của người dùng hiện tại
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Nguyễn Văn A
 *               phone:
 *                 type: string
 *                 example: "0901234567"
 *               avatarUrl:
 *                 type: string
 *                 example: https://example.com/avatar.png
 *     responses:
 *       200:
 *         description: Cập nhật thông tin cá nhân thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 */
userRouter.patch("/me", validate(updateMyUserSchema), userController.updateMe);
/**
 * @swagger
 * /api/users/me/password:
 *   patch:
 *     summary: Đổi mật khẩu tài khoản hiện tại
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - oldPassword
 *               - newPassword
 *             properties:
 *               oldPassword:
 *                 type: string
 *                 format: password
 *                 example: "123456"
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 example: "NewPass@123"
 *     responses:
 *       200:
 *         description: Đổi mật khẩu thành công
 *       400:
 *         description: Mật khẩu cũ không đúng hoặc mật khẩu mới không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 */
userRouter.patch(
    "/me/password",
    validate(changePasswordSchema),
    userController.changePassword,
);

// Quyền AD vói MN
/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Lấy danh sách toàn bộ người dùng (Admin / Manager)
 *     tags: [Users]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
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
 *         description: Lấy danh sách người dùng thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập (Yêu cầu ADMIN hoặc MANAGER)
 */
userRouter.get(
    "/",
    authorizeRoles("ADMIN", "MANAGER"),
    userController.getUsers,
);
/**
 * @swagger
 * /api/users/shifts:
 *   post:
 *     summary: Phân ca trực / ca làm việc cho nhân viên (Admin / Manager)
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - shiftDate
 *               - startTime
 *               - endTime
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 2
 *               shiftDate:
 *                 type: string
 *                 format: date
 *                 example: "2026-11-26"
 *               startTime:
 *                 type: string
 *                 example: "08:00"
 *               endTime:
 *                 type: string
 *                 example: "17:00"
 *               note:
 *                 type: string
 *                 example: Ca trực bảo trì xưởng A
 *     responses:
 *       201:
 *         description: Phân ca thành công
 *       400:
 *         description: Dữ liệu ca trực không hợp lệ hoặc trùng lịch
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 */
userRouter.post(
    "/shifts",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(shiftSchema),
    userController.assignShift,
);
/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Lấy thông tin chi tiết của một người dùng theo ID (Admin / Manager)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của người dùng
 *     responses:
 *       200:
 *         description: Lấy thông tin người dùng thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy người dùng
 */
userRouter.get(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(idParamSchema),
    userController.getOneUser,
);
/**
 * @swagger
 * /api/users/{id}:
 *   patch:
 *     summary: Cập nhật thông tin người dùng theo ID (Admin / Manager)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của người dùng
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Trần Văn B
 *               role:
 *                 type: string
 *                 example: TECHNICIAN
 *               phone:
 *                 type: string
 *                 example: "0987654321"
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Cập nhật người dùng thành công
 *       400:
 *         description: Dữ liệu đầu vào không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy người dùng
 */
userRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(updateUserSchema),
    userController.updateUser,
);
/**
 * @swagger
 * /api/users/{id}/specialties:
 *   post:
 *     summary: Gán chuyên môn kỹ thuật cho nhân viên (Admin / Manager)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của người dùng
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - specialtyId
 *             properties:
 *               specialtyId:
 *                 type: integer
 *                 example: 1
 *               level:
 *                 type: string
 *                 example: SENIOR
 *     responses:
 *       201:
 *         description: Gán chuyên môn thành công
 *       400:
 *         description: Dữ liệu không hợp lệ hoặc nhân viên đã có chuyên môn này
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy người dùng hoặc chuyên môn
 */
userRouter.post(
    "/:id/specialties",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(specialtySchema),
    userController.assignSpecialty,
);
/**
 * @swagger
 * /api/users/{id}/specialties/{specialtyId}:
 *   delete:
 *     summary: Gỡ chuyên môn kỹ thuật khỏi nhân viên (Admin / Manager)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của người dùng
 *       - in: path
 *         name: specialtyId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của chuyên môn cần gỡ
 *     responses:
 *       200:
 *         description: Gỡ chuyên môn thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Không có quyền truy cập
 *       404:
 *         description: Không tìm thấy dữ liệu
 */
userRouter.delete(
    "/:id/specialties/:specialtyId",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(removeSpecialtySchema),
    userController.removeSpecialty,
);

// Admin
/**
 * @swagger
 * /api/users/register:
 *   post:
 *     summary: Tạo tài khoản người dùng mới (Chỉ ADMIN)
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - fullName
 *               - role
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: tech01@risova.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: "123456"
 *               fullName:
 *                 type: string
 *                 example: Lê Kỹ Thuật
 *               role:
 *                 type: string
 *                 example: TECHNICIAN
 *               phone:
 *                 type: string
 *                 example: "0912345678"
 *     responses:
 *       201:
 *         description: Tạo tài khoản thành công
 *       400:
 *         description: Email đã tồn tại hoặc dữ liệu không hợp lệ
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Chỉ ADMIN mới có quyền thực hiện
 */
userRouter.post(
    "/register",
    authorizeRoles("ADMIN"),
    validate(registerSchema),
    userController.register,
);
/**
 * @swagger
 * /api/users/{id}/reset-password:
 *   post:
 *     summary: Đặt lại mật khẩu mặc định cho người dùng (Chỉ ADMIN)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID của người dùng cần reset mật khẩu
 *     responses:
 *       200:
 *         description: Đặt lại mật khẩu thành công
 *       401:
 *         description: Chưa đăng nhập
 *       403:
 *         description: Chỉ ADMIN mới có quyền thực hiện
 *       404:
 *         description: Không tìm thấy người dùng
 */
userRouter.post(
    "/:id/reset-password",
    authorizeRoles("ADMIN"),
    userController.resetPassword,
);

export default userRouter;
