import { NotFoundException } from "../common/helpers/error.helper.js";
import {
    formatPaginated,
    parsePagination,
} from "../common/helpers/pagination.helper.js";
import notificationRepository from "../repository/notification.repository.js";

const toDto = (n) => ({ ...n, id: Number(n.id) });

const notificationService = {
    findAll: async (userId, filters) => {
        const { page, limit, offset } = parsePagination(filters);
        const { rows, total } = await notificationRepository.findAll(
            userId,
            filters,
            limit,
            offset,
        );
        return formatPaginated(rows.map(toDto), total, page, limit);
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
        if (notification.isRead) return toDto(notification);
        await notificationRepository.markRead(id, userId);
        return toDto({ ...notification, isRead: true, readAt: new Date() });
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
