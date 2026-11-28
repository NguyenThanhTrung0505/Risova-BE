import { responseSuccess } from "../common/helpers/response.helper.js";
import assetService from "../services/asset.service.js";

const assetController = {
    getAll: async (req, res, next) => {
        try {
            const data = await assetService.getAll(req.query);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    getAssetCode: async (req, res, next) => {
        try {
            const data = await assetService.getAssetCode(req.params.assetCode);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    getOne: async (req, res, next) => {
        try {
            const data = await assetService.getAssetDetail(req.params.id);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    create: async (req, res, next) => {
        try {
            const data = await assetService.createAsset(
                req.body,
                req.user,
                req.ip,
            );
            const resData = responseSuccess(
                data,
                "Tạo thiết bị thành công",
                201,
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    update: async (req, res, next) => {
        try {
            const data = await assetService.updateAsset(
                req.params.id,
                req.body,
                req.user,
                req.ip,
            );
            const resData = responseSuccess(
                data,
                "Cập nhật thiết bị thành công",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    getThresholds: async (req, res, next) => {
        try {
            const data = await assetService.getThresholds(req.params.id);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    createThreshold: async (req, res, next) => {
        try {
            const data = await assetService.createThreshold(
                req.params.id,
                req.body,
                req.user,
            );
            const resData = responseSuccess(data, "Đã lưu ngưỡng cảnh báo");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    setThresholds: async (req, res, next) => {
        try {
            const data = await assetService.setThresholds(
                req.params.id,
                req.body,
                req.user,
            );
            const resData = responseSuccess(data, "Đã lưu ngưỡng cảnh báo");
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    updateThresholds: async (req, res, next) => {
        try {
            const data = await assetService.updateThresholds(
                req.params.id,
                req.params.thresholdId,
                req.body,
                req.user,
            );
            const resData = responseSuccess(
                data,
                "Đã cập nhật ngưỡng cảnh báo",
            );
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    deleteThresholds: async (req, res, next) => {
        try {
            const data = await assetService.deleteThresholds(
                req.params.id,
                req.params.thresholdId,
                req.user,
            );
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    getBom: async (req, res, next) => {
        try {
            const data = await assetService.getBom({
                id: req.params.id,
                query: req.query,
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },

    setBom: async (req, res, next) => {
        try {
            const data = await assetService.setBom({
                id: req.params.id,
                items: req.body,
                query: req.query,
                actor: req.user,
                ip: req.ip,
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default assetController;
