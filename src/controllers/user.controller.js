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
            const data = await userService.getMeDirectory(req.user.id);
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
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    changePassword: async (req, res, next) => {
        try {
            await userService.changePassword(req.user.id, req.body);
            const resData = responseSuccess("Đổi mật khẩu thành công");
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
            const data = await userService.updateStatus(
                req.params.id,
                req.body,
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
                req.params.id,
                req.body,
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
    assignShift: async (req, res, next) => {
        try {
            const data = await userService.scheduleUserShift(req.body);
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
        const results = await userService.register(req.body);
        const resData = responseSuccess(results);
        res.status(resData.statusCode).json(resData);
    },
    resetPassword: async (req, res, next) => {
        const results = await userService.resetPassword({
            data: req.body,
            id: req.params.id,
        });
        const resData = responseSuccess(results);
        res.status(resData.statusCode).json(resData);
    },
};

export default userController;
