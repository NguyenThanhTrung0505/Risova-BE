import notificationRepository from "../../repository/notification.repository.js";
import { db } from "../../prisma/db.js";

export const createNotification = async (data, tx = db) => {
    return await notificationRepository.create(data, tx);
};

// Tạo cùng một loại thông báo cho nhiều người dùng
export const createNotifications = async (userIds, data, tx = db) => {
    const notifications = [];
    for (const userId of [...new Set(userIds)]) {
        notifications.push(
            await notificationRepository.create(
                {
                    ...data,
                    userId,
                },
                tx,
            ),
        );
    }

    return notifications;
};
