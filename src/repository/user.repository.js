import { db } from "../prisma/db.ts";

const userRepository = {
    findById: async (id) => {
        return await db.orm.public.Users.where({ id: Number(id) }).first();
    },
    findManagerIds: async () => {
        const managers = await db.orm.public.Users.where({
            role: "MANAGER",
            isActive: true,
        }).all();
        return managers.map((user) => user.id);
    },
    findInventoryStaffIds: async () => {
        const managers = await db.orm.public.Users.where({
            role: "INVENTORY_STAFF",
            isActive: true,
        }).all();
        return managers.map((user) => user.id);
    },
    findTechnicianIds: async () => {
        const managers = await db.orm.public.Users.where({
            role: "TECHNICIAN",
            isActive: true,
        }).all();
        return managers.map((user) => user.id);
    },

    getAllUserSpecialties: async (id) => {
        const user = await db.orm.public.Users.where({ id: id })
            .include("userShifts", (p) => p.include("shift"))
            .include("userSpecialties", (p) => p.include("specialty"))
            .first();
        return {
            id: user.id,
            employeeCode: user.employeeCode,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isActive: user.isActive,
            isAvailable: user.isAvailable,
            mustChangePassword: user.mustChangePassword,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            userShifts: user.userShifts.map((item) => ({
                id: item.id,
                name: item.name,
                startTime: item.startTime,
                endTime: item.endTime,
                createAt: item.createAt,
                updateAt: item.updateAt,
            })),

            specialties: user.userSpecialties.map((item) => ({
                id: item.specialty.id,
                name: item.specialty.name,
                skillLevel: item.skillLevel,
                isActive: item.specialty.isActive,
                createdAt: item.createdAt,
                updatedAt: item.updatedAt,
            })),
        };
    },

    getDirectory: async () => {
        return await db.orm.public.Users.where({ isActive: true })
            .select("id", "employeeCode", "fullName", "role", "isAvailable")
            .orderBy((u) => u.fullName.asc())
            .all();
    },
    updateProfile: async ({ data, userId }) => {
        return await db.orm.public.Users.where({ id: userId }).update({
            fullName: data.fullName,
            email: data.email,
            phone: data.phone,
        });
    },

    findAll: async ({ role, isActive, isAvailable, search, limit, offset }) => {
        const filter = {};
        if (role) filter.role = role;
        if (isActive !== undefined)
            filter.isActive = String(isActive) === "true";
        if (isAvailable !== undefined)
            filter.isAvailable = String(isAvailable) === "true";
        let query = db.orm.public.Users.where(filter);
        if (search) query = query.where((u) => u.fullName.ilike(`%${search}%`));
        const totalRows = await query.aggregate((a) => {
            return {
                total: a.count(),
            };
        });
        const rows = await query
            .include("userShifts")
            .include("userSpecialties")
            .limit(limit)
            .offset(offset)
            .all();
        return { rows, total: totalRows.total };
    },

    updateUser: async (id, data, tx = db) => {
        return await tx.orm.public.Users.where({ id: Number(id) }).update(data);
    },
    replaceSpecialties: async (userId, specialties, tx = db) => {
        await tx.orm.public.UserSpecialties.where({
            userId: Number(userId),
        }).deleteAll();
        const seen = new Set();
        for (const item of specialties) {
            if (seen.has(item.specialtyId)) continue; //kiểm tra tồn tại
            seen.add(item.specialtyId);
            await tx.orm.public.UserSpecialties.create({
                userId: Number(userId),
                specialtyId: Number(item.specialtyId),
                skillLevel: Number(item.skillLevel ?? 1),
            });
        }
    },
    assignSpecialty: async ({ userId, specialtyId, skillLevel }) => {
        const existing = await db.orm.public.UserSpecialties.where({
            userId: Number(userId),
            specialtyId: Number(specialtyId),
        }).first();

        if (existing) {
            return await db.orm.public.UserSpecialties.where({
                userId: Number(userId),
                specialtyId: Number(specialtyId),
            }).update({ skillLevel: Number(skillLevel) });
        }

        return await db.orm.public.UserSpecialties.create({
            userId: Number(userId),
            specialtyId: Number(specialtyId),
            skillLevel: Number(skillLevel),
        });
    },
    assignUserShift: async ({ userId, shiftId, workDate }) => {
        const dateObj = new Date(workDate);
        const existing = await db.orm.public.UserShifts.where({
            userId: Number(userId),
            workDate: dateObj,
        }).first();

        if (existing) {
            return await db.orm.public.UserShifts.where({
                id: existing.id,
            }).update({
                shiftId: Number(shiftId),
            });
        }

        return await db.orm.public.UserShifts.create({
            userId: Number(userId),
            shiftId: Number(shiftId),
            workDate: dateObj,
        });
    },

    register: async (data, tx = db) => {
        return await tx.orm.public.Users.create({
            employeeCode: data.employeeCode,
            fullName: data.fullName,
            email: data.email,
            passwordHash: data.passwordHash,
            phone: data.phone ?? null,
            role: data.role,
            isAvailable: data.isAvailable ?? true,
            mustChangePassword: data.mustChangePassword ?? true,
        });
    },
    resetPassword: async ({ data, id }) => {
        const result = await db.orm.public.Users.whereUnique({ id: id }).update(
            {
                mustChangePassword: data.mustChangePassword,
                failedLoginAttempts: data.failedLoginAttempts,
            },
        );
        return result;
    },

    removeSpecialty: async (userId, specialtyId) => {
        return await db.orm.public.UserSpecialties.where({
            userId: Number(userId),
            specialtyId: Number(specialtyId),
        }).deleteAll();
    },
};

export default userRepository;
