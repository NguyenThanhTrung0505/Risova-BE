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

workShiftRouter.get("/", workShiftController.getAll);
workShiftRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(createWorkShiftSchema),
    workShiftController.createWorkShift,
);
workShiftRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(updateWorkShiftSchema),
    workShiftController.updateWorkShift,
);
workShiftRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(paramsWorkShiftSchema),
    workShiftController.deleteWorkShift,
);
workShiftRouter.get(
    "/:id/members",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(paramsWorkShiftSchema),
    workShiftController.getUserWorkShift,
);
workShiftRouter.post(
    "/:id/members",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(addUserWorkShiftSchema),
    workShiftController.addUserWorkShift,
);
workShiftRouter.delete(
    "/:id/members/:userId",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(params2WorkShiftSchema),
    workShiftController.deleteUserWorkShift,
);

export default workShiftRouter;
