import { db } from "../prisma/db.ts";
const authRepository = {
    findUser: async (email) => {
        const user = await db.orm.public.Users.where({ email }).first();
        return user;
    },
    findUserById: async (id) => {
        return await db.orm.public.Users.where({ id }).first();
    },
    findPasswordForget: async (userId) => {
        return await db.orm.public.PasswordForgets.where({ userId }).first();
    },
    saveOtp: async ({ userId, tokenHash, expiresAt }) => {
        await db.orm.public.PasswordForgets.where({ userId }).deleteAll();
        return await db.orm.public.PasswordForgets.create({
            userId,
            tokenHash,
            expiresAt,
            failedAttempts: 0,
            isUsed: false,
            lastSentAt: new Date(),
        });
    },
    saveResetToken: async (userId, { resetTokenHash, resetExpiresAt }) => {
        return await db.orm.public.PasswordForgets.where({ userId }).update({
            isUsed: true,
            resetTokenHash,
            resetExpiresAt,
        });
    },

    findByResetTokenHash: async (resetTokenHash) => {
        return await db.orm.public.PasswordForgets.where({
            resetTokenHash,
        }).first();
    },

    deleteByUserId: async (userId) => {
        return await db.orm.public.PasswordForgets.where({
            userId,
        }).deleteAll();
    },
    increaseFailedAttempts: async (record) => {
        return await db.orm.public.PasswordForgets.where({
            userId: record.userId,
        }).update({ failedAttempts: record.failedAttempts + 1 });
    },

    updatePassword: async (userId, passwordHash) => {
        return await db.orm.public.Users.where({ id: userId }).update({
            passwordHash,
            mustChangePassword: false,
            failedLoginAttempts: 0,
        });
    },

    recordLoginFailure: async (user) => {
        return await db.orm.public.Users.where({ id: user.id }).update({
            failedLoginAttempts: Number(user.failedLoginAttempts || 0) + 1,
        });
    },

    recordLoginSuccess: async (userId) => {
        return await db.orm.public.Users.where({ id: userId }).update({
            failedLoginAttempts: 0,
            lastLoginAt: new Date(),
        });
    },
};

export default authRepository;
