import { responseSuccess } from "../common/helpers/response.helper.js";
import failureCodeService from "../services/failureCode.service.js";

const failureCodeController = {
    getAll: async (req, res, next) => {
        try {
            const data = await failureCodeService.getAll(req.query);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    create: async (req, res, next) => {
        try {
            const data = await failureCodeService.create(req.body);
            const resData = responseSuccess(
                data,
                "Tạo mã hỏng thành công",
                201,
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    update: async (req, res, next) => {
        try {
            const data = await failureCodeService.update(
                req.params.id,
                req.body,
            );
            const resData = responseSuccess(
                data,
                "Cập nhật mã hỏng thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    delete: async (req, res, next) => {
        try {
            const data = await failureCodeService.delete(req.params.id);
            const resData = responseSuccess(data, "Xóa mã hỏng thành công");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default failureCodeController;
