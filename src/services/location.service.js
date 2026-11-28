import locationRepository from "../repository/location.repository.js";
import { AppError, NotFoundException } from "../common/helpers/error.helper.js";

const buildLocationTree = (items, parentId = null) => {
    return items
        .filter((item) => item.parentId === parentId)
        .sort((a, b) => a.id - b.id) //sắp tăng
        .map((item) => ({
            ...item,
            children: buildLocationTree(items, item.id),
        }));
};

const locationService = {
    getList: async () => {
        const all = await locationRepository.findAll();
        if (!all) {
            throw new AppError("Lỗi hệ thống");
        }
        return all;
    },

    getTree: async () => {
        const all = await locationRepository.findAll();
        return buildLocationTree(all, null);
    },

    getById: async (id) => {
        const result = await locationRepository.findById(id);
        if (!result) {
            throw new NotFoundException("Không tìm thấy địa điểm");
        }
        return result;
    },

    createLocation: async (data) => {
        if (data.parentId) {
            const parent = await locationRepository.findById(data.parentId);
            if (!parent)
                throw new NotFoundException(
                    `Vị trí cha có id là ${data.parentId} không tồn tại`,
                );
        }
        return await locationRepository.create(data);
    },

    updateLocation: async (id, data) => {
        const existing = await locationRepository.findById(id);
        if (!existing) throw new NotFoundException("Không tìm thấy vị trí");
        if (data.parentId && Number(data.parentId) === Number(id)) {
            throw new AppError("Vị trí cha không thể là chính nó", 400);
        }
        await locationRepository.update(id, data);
        return await locationRepository.findById(id);
    },

    deleteLocation: async (id) => {
        const result = await locationRepository.findById(id);
        if (!result) {
            throw new NotFoundException("Không tìm thấy địa điểm");
        }
        const checkLocation = await locationRepository.checkLocation(id);
        if (checkLocation) {
            throw new AppError(
                "Còn vị trí con hoặc thiết bị, không thể xóa",
                409,
            );
        }
        await locationRepository.delete(id);
        return true;
    },
};

export default locationService;
