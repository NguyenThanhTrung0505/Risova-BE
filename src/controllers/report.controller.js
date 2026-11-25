import { responseSuccess } from "../common/helpers/response.helper.js";
import reportService from "../services/report.service.js";

const reportController = {
    overview: async (req, res, next) => {
        try {
            const result = await reportService.overview(req.query);
            const resData = responseSuccess(
                result,
                "Lấy báo cáo tổng quan thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    groupBy: async (req, res, next) => {
        try {
            const result = await reportService.groupBy({
                ...req.query,
                column: req.params.column,
            });
            const resData = responseSuccess(
                result,
                "Lấy dữ liệu thống kê thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default reportController;
