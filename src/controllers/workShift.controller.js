import { responseSuccess } from "../common/helpers/response.helper.js";
import workShiftService from "../services/workShift.service.js";

const workShiftController = {
    getAll: async (req, res, next) => {
        try {
            const data = await workShiftService.getAll(req.query);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    createWorkShift: async (req, res, next) => {
        try {
            const data = await workShiftService.createWorkShift(req.body);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    updateWorkShift: async (req, res, next) => {
        try {
            const data = await workShiftService.updateWorkShift({
                data: req.body,
                id: req.params.id,
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    deleteWorkShift: async (req, res, next) => {
        try {
            const data = await workShiftService.deleteWorkShift(req.params.id);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    getUserWorkShift: async (req, res, next) => {
        try {
            const data = await workShiftService.getUserWorkShift({
                query: req.query,
                id: req.params.id,
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    addUserWorkShift: async (req, res, next) => {
        try {
            const data = await workShiftService.addUserWorkShift({
                id: req.params.id,
                data: req.body,
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    deleteUserWorkShift: async (req, res, next) => {
        try {
            const data = await workShiftService.deleteUserWorkShift({
                id: req.params.id,
                userId: req.params.userId,
                workDate: /^\d{4}-\d{2}-\d{2}$/.test(req.query.workDate ?? "")
                    ? req.query.workDate
                    : undefined,
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default workShiftController;
