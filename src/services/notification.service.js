import { NotFoundException } from "../common/helpers/error.helper.js";
import { parsePagination } from "../common/helpers/pagination.helper.js";
import notificationRepository from "../repository/notification.repository.js";

const notificationService = {
    findAll: async (userId, filters) => {
        const { from, to } = filters;
        const { page, limit, offset } = parsePagination(query);
        let notifications = await notificationRepository.findAll(
            userId,
            filters,
            limit,
            offset,
        );
        if (from) {
            notifications = notifications.filter(
                (item) => new Date(item.createdAt) >= from,
            );
        }
        if (to) {
            notifications = notifications.filter(
                (item) => new Date(item.createdAt) <= to,
            );
        }
        notifications.sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
        );
        const total = notifications.length;
        return formatPaginated(notifications, total, page, limit);
    },

    countUnread: async (userId) => {
        return await notificationRepository.countUnread(userId);
    },

    markRead: async (id, userId) => {
        const notification = await notificationRepository.findById(id, userId);
        if (!notification)
            throw new NotFoundException(
                "Không tìm thấy thông báo của người dùng này",
            );
        if (notification.isRead) return notification;
        await notificationRepository.markRead(id, userId);
        return {
            ...notification,
            id: String(notification.id),
            isRead: true,
            readAt: new Date(),
        };
    },

    markAllRead: async (userId) => {
        return await notificationRepository.markAllRead(userId);
    },

    delete: async (id, userId) => {
        const notification = await notificationRepository.findById(id, userId);
        if (!notification)
            throw new NotFoundException(
                "Không tìm thấy thông báo của người dùng này",
            );
        await notificationRepository.delete(id, userId);
        return true;
    },
};

export default notificationService;
