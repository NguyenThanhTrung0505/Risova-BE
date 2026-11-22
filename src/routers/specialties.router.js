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
specialtiesRouter.get("/", specialtiesController.getAll);
specialtiesRouter.post(
    "/",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(createSpecialtySchema),
    specialtiesController.createSpecialties,
);
specialtiesRouter.patch(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(updateSpecialtySchema),
    specialtiesController.updateSpecialties,
);
specialtiesRouter.delete(
    "/:id",
    authorizeRoles("ADMIN", "MANAGER"),
    validate(deleteSpecialtySchema),
    specialtiesController.deleteSpecialties,
);

export default specialtiesRouter;
