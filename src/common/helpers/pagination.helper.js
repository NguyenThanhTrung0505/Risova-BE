const PAGE_DEFAULT = 1;
const SIZE_DEFAULT = 10;
const SIZE_MAX = 200;

export const parsePagination = (query = {}) => {
    let page = Number(query.page);
    let limit = Number(query.pageSize ?? query.limit);
    if (!Number.isSafeInteger(page) || page < 1) page = PAGE_DEFAULT;
    if (!Number.isSafeInteger(limit) || limit < 1) limit = SIZE_DEFAULT;
    if (limit > SIZE_MAX) limit = SIZE_MAX;
    return { page, limit, offset: (page - 1) * limit };
};

export const formatPaginated = (items, total, page, limit) => ({
    items,
    pagination: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.ceil(Number(total) / limit),
    },
});
