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

locationRouter.get("/", locationController.getList);
locationRouter.get("/tree", locationController.getTree);
locationRouter.get("/:id", locationController.getById);
locationRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(createLocationSchema),
    locationController.create,
);
locationRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER", "TECHNICIAN"),
    validate(updateLocationSchema),
    locationController.update,
);
locationRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(deleteLocationSchema),
    locationController.delete,
);

export default locationRouter;
