import auditService from "../services/audit.service.js";
import { responseSuccess } from "../common/helpers/response.helper.js";

const auditController = {
    findAll: async (req, res, next) => {
        try {
            const result = await auditService.findAll(req.query);
            const resData = responseSuccess(result, "Lấy dữ liệu thành công");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    findById: async (req, res, next) => {
        try {
            const { id } = req.params;
            const result = await auditService.findById(id);
            const resData = responseSuccess(result, "Lấy dữ liệu thành công");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default auditController;
