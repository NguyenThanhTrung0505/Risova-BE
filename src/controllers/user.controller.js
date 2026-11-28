import { responseSuccess } from "../common/helpers/response.helper.js";
import userService from "../services/user.service.js";

const userController = {
    getMe: async (req, res, next) => {
        try {
            const data = await userService.getProfile(req.user.id);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    getMeDirectory: async (req, res, next) => {
        try {
            const data = await userService.getMeDirectory();
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    updateMe: async (req, res, next) => {
        try {
            const data = await userService.updateProfile({
                data: req.body,
                userId: req.user.id,
                ip: req.ip,
            });
            const resData = responseSuccess(
                data,
                "Cập nhật thông tin thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    changePassword: async (req, res, next) => {
        try {
            await userService.changePassword(req.user.id, req.body, req.ip);
            const resData = responseSuccess(null, "Đổi mật khẩu thành công");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    getUsers: async (req, res, next) => {
        try {
            const data = await userService.getUsers(req.query);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    getOneUser: async (req, res, next) => {
        try {
            const data = await userService.getOneUser(req.params.id);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    updateUser: async (req, res, next) => {
        try {
            const data = await userService.updateUser(
                req.user,
                req.params.id,
                req.body,
                req.ip,
            );
            const resData = responseSuccess(
                data,
                "Cập nhật nhân sự thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    assignSpecialty: async (req, res, next) => {
        try {
            const data = await userService.setTechnicianSpecialty(
                req.user,
                req.params.id,
                req.body,
                req.ip,
            );
            const resData = responseSuccess(
                data,
                "Cập nhật chuyên môn thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    removeSpecialty: async (req, res, next) => {
        try {
            await userService.removeSpecialty(
                req.user,
                req.params.id,
                req.params.specialtyId,
                req.ip,
            );
            const resData = responseSuccess(true, "Đã gỡ chuyên môn");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    assignShift: async (req, res, next) => {
        try {
            const data = await userService.scheduleUserShift(
                req.user,
                req.body,
                req.ip,
            );
            const resData = responseSuccess(
                data,
                "Phân ca làm việc thành công",
                201,
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    register: async (req, res, next) => {
        try {
            const results = await userService.register(
                req.user,
                req.body,
                req.ip,
            );
            const resData = responseSuccess(
                results,
                "Tạo tài khoản thành công",
                201,
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    resetPassword: async (req, res, next) => {
        try {
            const results = await userService.resetPassword(
                req.user,
                req.params.id,
                req.ip,
            );
            const resData = responseSuccess(
                results,
                "Đã đặt lại mật khẩu. Hãy gửi mật khẩu tạm cho nhân viên, hệ thống sẽ không hiển thị lại.",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default userController;
