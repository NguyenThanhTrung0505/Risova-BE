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
        fullMame: z.string().trim().min(1).max(100).optional(),
        email: z.string().trim().min(1).max(100).optional(),
        phone: z.string().trim().max(20).nullish(),
        role: z.enum(USER_ROLES).optional(),
        isAvailable: z.boolean().optional(),
        specialties: z.array(userSpecialtySchema).optional(),
    }),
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
    body: z.object({
        oldPassword: z.string().min(1),
        newPassword: z.string().min(6, "Mật khẩu mới tối thiểu 6 ký tự"),
    }),
});

// lấy thông tin cá nhân và cập nhật, đổi pass dành cho tất cả
userRouter.get("/me", userController.getMe);
userRouter.get("/directory", userController.getMeDirectory);
userRouter.patch("/me", validate(updateMyUserSchema), userController.updateMe);
userRouter.patch(
    "/me/password",
    validate(changePasswordSchema),
    userController.changePassword,
);

// Quyền AD vói MN
userRouter.get(
    "/",
    authorizeRoles("ADMIN", "MANAGER"),
    userController.getUsers,
);
userRouter.get(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    userController.getOneUser,
);
userRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(updateUserSchema),
    userController.updateUser,
);
userRouter.post(
    "/:id/specialties",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(specialtySchema),
    userController.assignSpecialty,
);
userRouter.post(
    "/shifts",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(shiftSchema),
    userController.assignShift,
);

// Admin
userRouter.post(
    "/register",
    authorizeRoles("ADMIN"),
    validate(updateUserSchema),
    userController.register,
);
userRouter.post(
    "/:id/reset-password",
    authorizeRoles("ADMIN"),
    userController.resetPassword,
);

export default userRouter;
