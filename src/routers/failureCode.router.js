import express from "express";
import { z } from "zod";
import failureCodeController from "../controllers/failureCode.controller.js";
import { authorizeRoles } from "../common/middlewares/authorize.middleware.js";
import { validate } from "../common/middlewares/validate.middleware.js";

const failureCodeRouter = express.Router();

const createFailureCodeSchema = z.object({
    body: z.object({
        code: z.string().min(2).max(30),
        name: z.string().min(2).max(150),
        category: z.string().max(50).nullable().optional(),
    }),
});

const updateFailureCodeSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
    body: z.object({
        code: z.string().min(2).max(30).nullable().optional(),
        name: z.string().min(2).max(150).nullable().optional(),
        category: z.string().max(50).nullable().optional(),
        isActive: z.boolean().nullable().optional(),
    }),
});

const deleteFailureCodeSchema = z.object({
    params: z.object({
        id: z.coerce.number().int().positive(),
    }),
});

failureCodeRouter.get("/", failureCodeController.getAll);
failureCodeRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(createFailureCodeSchema),
    failureCodeController.create,
);
failureCodeRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(updateFailureCodeSchema),
    failureCodeController.update,
);
failureCodeRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(deleteFailureCodeSchema),
    failureCodeController.delete,
);

export default failureCodeRouter;
