import { db } from "../prisma/db.ts";

const locationRepository = {
    findAll: async () => {
        return await db.orm.public.Locations.where({ isActive: true }).all();
    },

    findById: async (id) => {
        return await db.orm.public.Locations.where({ id: Number(id) }).first();
    },

    create: async (data) => {
        return await db.orm.public.Locations.create(data);
    },

    update: async (id, data) => {
        return await db.orm.public.Locations.where({ id: Number(id) }).update(
            data,
        );
    },

    checkLocation: async (id) => {
        const childrenLocation = await db.orm.public.Locations.where({
            parentId: Number(id),
        }).first();
        if (childrenLocation) {
            return childrenLocation;
        }
        const assetLocation = await db.orm.public.Assets.where({
            locationId: Number(id),
        }).first();
        if (assetLocation) {
            return assetLocation;
        }
        return false;
    },
    delete: async (id) => {
        return await db.orm.public.Locations.where({ id: Number(id) }).delete();
    },
};

export default locationRepository;
