import { responseSuccess } from "../common/helpers/response.helper.js";
import notificationService from "../services/notification.service.js";

const notificationController = {
    findAll: async (req, res, next) => {
        try {
            const result = await notificationService.findAll(
                req.user.id,
                req.query,
            );
            const resData = responseSuccess(
                result,
                "Đã nhận thông báo thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    countUnread: async (req, res, next) => {
        try {
            const count = await notificationService.countUnread(req.user.id);
            const resData = responseSuccess(count);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    markRead: async (req, res, next) => {
        try {
            const result = await notificationService.markRead(
                req.params.id,
                req.user.id,
            );
            const resData = responseSuccess(
                result,
                "Thông báo đã được đánh dấu là đã đọc",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    markAllRead: async (req, res, next) => {
        try {
            await notificationService.markAllRead(req.user.id);
            const resData = responseSuccess(
                true,
                "Tất cả thông báo đã được đánh dấu là đã đọc",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    delete: async (req, res, next) => {
        try {
            await notificationService.delete(req.params.id, req.user.id);
            const resData = responseSuccess(
                true,
                "Tất cả thông báo Thông báo đã bị xóa thành công đã được đánh dấu là đã đọc",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default notificationController;
