import { responseSuccess } from "../common/helpers/response.helper.js";
import specialtiesService from "../services/specialties.service.js";

const specialtiesController = {
    getAll: async (req, res, next) => {
        try {
            const data = await specialtiesService.getAll(req.query);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    createSpecialties: async (req, res, next) => {
        try {
            const data = await specialtiesService.createSpecialties(req.body);
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    updateSpecialties: async (req, res, next) => {
        try {
            const data = await specialtiesService.updateSpecialties({
                data: req.body,
                id: req.params.id,
            });
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
    deleteSpecialties: async (req, res, next) => {
        try {
            const data = await specialtiesService.deleteSpecialties(
                req.params.id,
            );
            const resData = responseSuccess(data);
            res.status(resData.statusCode).json(resData);
        } catch (error) {
            next(error);
        }
    },
};

export default specialtiesController;
