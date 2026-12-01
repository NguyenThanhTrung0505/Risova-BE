import { db } from "../prisma/db.ts";
import { and } from "@prisma/orm-postgres/orm-client";

const hoursBetween = (start, end) =>
    Math.max(0, new Date(end) - new Date(start)) / 3600000;

const reportRepository = {
    // Lấy work orders trong khoảng thời gian
    findOrders: async (from, to) =>
        db.orm.public.WorkOrders.where((w) =>
            and(w.createdAt.gte(from), w.createdAt.lte(to)),
        ).all(),

    summary: async (from, to, preloaded) => {
        const orders =
            preloaded ?? (await reportRepository.findOrders(from, to));

        const completed = orders.filter((w) =>
            ["COMPLETED", "CLOSED"].includes(w.status),
        );
        const open = orders.filter((w) =>
            ["OPEN", "ASSIGNED", "IN_PROGRESS", "ON_HOLD"].includes(w.status),
        );
        const failures = orders.filter((w) =>
            ["REPAIR", "EMERGENCY"].includes(w.woType),
        );
        const mttrOrders = completed.filter(
            (w) => w.woType !== "PREVENTIVE" && w.actualStart && w.actualEnd,
        );

        return {
            total_work_orders: orders.length,
            completed: completed.length,
            open: open.length,
            cancelled: orders.filter((w) => w.status === "CANCELLED").length,
            emergency: orders.filter((w) => w.woType === "EMERGENCY").length,
            failures: failures.length,
            mttr_hours:
                mttrOrders.length > 0
                    ? Number(
                          (
                              mttrOrders.reduce(
                                  (sum, w) =>
                                      sum +
                                      hoursBetween(w.actualStart, w.actualEnd),
                                  0,
                              ) / mttrOrders.length
                          ).toFixed(2),
                      )
                    : 0,
            labor_hours: orders.reduce(
                (sum, w) => sum + Number(w.laborHours || 0),
                0,
            ),
            actual_cost: orders.reduce(
                (sum, w) => sum + Number(w.actualCost || 0),
                0,
            ),
            estimated_cost: orders.reduce(
                (sum, w) => sum + Number(w.estimatedCost || 0),
                0,
            ),
        };
    },

    pmCompliance: async (from, to, preloaded) => {
        const orders =
            preloaded ?? (await reportRepository.findOrders(from, to));
        const planned = orders.filter(
            (w) => w.woType === "PREVENTIVE" && w.status !== "CANCELLED",
        );
        const done = planned.filter((w) =>
            ["COMPLETED", "CLOSED"].includes(w.status),
        );
        const onTime = done.filter(
            (w) =>
                !w.scheduledEnd ||
                (w.actualEnd &&
                    new Date(w.actualEnd) <= new Date(w.scheduledEnd)),
        );

        return {
            planned: planned.length,
            done: done.length,
            on_time: onTime.length,
        };
    },

    groupBy: async (column, from, to, preloaded) => {
        const orders =
            preloaded ?? (await reportRepository.findOrders(from, to));
        const counts = new Map();

        for (const order of orders) {
            const key = column === "type" ? order.woType : order[column];

            counts.set(key, (counts.get(key) || 0) + 1);
        }

        return [...counts.entries()]
            .map(([key, count]) => ({ key, count }))
            .sort((a, b) => b.count - a.count);
    },

    monthly: async (to) => {
        const end = new Date(to);
        const start = new Date(end.getFullYear(), end.getMonth() - 5, 1);

        const orders = await reportRepository.findOrders(start, end);
        const months = [];

        for (let i = 0; i < 6; i++) {
            const date = new Date(start.getFullYear(), start.getMonth() + i, 1);
            const key = `${date.getFullYear()}-${String(
                date.getMonth() + 1,
            ).padStart(2, "0")}`;

            const monthlyOrders = orders.filter((w) => {
                const created = new Date(w.createdAt);
                return (
                    created.getFullYear() === date.getFullYear() &&
                    created.getMonth() === date.getMonth()
                );
            });

            months.push({
                month: key,
                created: monthlyOrders.length,
                completed: monthlyOrders.filter((w) =>
                    ["COMPLETED", "CLOSED"].includes(w.status),
                ).length,
                cost: monthlyOrders.reduce(
                    (sum, w) => sum + Number(w.actualCost || 0),
                    0,
                ),
            });
        }

        return months;
    },

    downtime: async (from, to) => {
        const events = await db.orm.public.DowntimeEvents.where((d) =>
            d.startedAt.lte(to),
        ).all();

        const filtered = events.filter(
            (d) => !d.endedAt || new Date(d.endedAt) >= from,
        );

        const totalHours = filtered.reduce((sum, d) => {
            const start =
                new Date(d.startedAt) < from ? from : new Date(d.startedAt);
            const endDate = d.endedAt ? new Date(d.endedAt) : new Date();
            const end = endDate > to ? to : endDate;

            return sum + hoursBetween(start, end);
        }, 0);

        return {
            total_hours: Number(totalHours.toFixed(1)),
            events: filtered.length,
        };
    },

    topDowntimeAssets: async (from, to, limit) => {
        const events = await db.orm.public.DowntimeEvents.where((d) =>
            d.startedAt.lte(to),
        ).all();

        const filtered = events.filter(
            (d) => !d.endedAt || new Date(d.endedAt) >= from,
        );

        const assetIds = [...new Set(filtered.map((d) => d.assetId))];
        if (!assetIds.length) return [];

        const assets = await db.orm.public.Assets.where((a) =>
            a.id.in(assetIds),
        )
            .select("id", "assetCode", "name")
            .all();

        const assetMap = new Map(assets.map((a) => [a.id, a]));
        const grouped = new Map();

        for (const event of filtered) {
            const start =
                new Date(event.startedAt) < from
                    ? from
                    : new Date(event.startedAt);
            const endDate = event.endedAt
                ? new Date(event.endedAt)
                : new Date();
            const end = endDate > to ? to : endDate;

            const current = grouped.get(event.assetId) || {
                events: 0,
                downtime_hours: 0,
            };

            current.events++;
            current.downtime_hours += hoursBetween(start, end);
            grouped.set(event.assetId, current);
        }

        return [...grouped.entries()]
            .map(([id, data]) => ({
                id,
                asset_code: assetMap.get(id)?.assetCode,
                name: assetMap.get(id)?.name,
                events: data.events,
                downtime_hours: Number(data.downtime_hours.toFixed(1)),
            }))
            .sort((a, b) => b.downtime_hours - a.downtime_hours)
            .slice(0, limit);
    },

    topFailureCodes: async (from, to, limit, preloaded) => {
        const orders =
            preloaded ?? (await reportRepository.findOrders(from, to));
        const filtered = orders.filter((w) => w.failureCodeId);

        const ids = [...new Set(filtered.map((w) => w.failureCodeId))];
        if (!ids.length) return [];

        const codes = await db.orm.public.FailureCodes.where((f) =>
            f.id.in(ids),
        ).all();

        const codeMap = new Map(codes.map((f) => [f.id, f]));
        const counts = new Map();

        for (const order of filtered) {
            counts.set(
                order.failureCodeId,
                (counts.get(order.failureCodeId) || 0) + 1,
            );
        }

        return [...counts.entries()]
            .map(([id, count]) => {
                const code = codeMap.get(id);
                return {
                    id,
                    code: code?.code,
                    name: code?.name,
                    category: code?.category,
                    count,
                };
            })
            .sort((a, b) => b.count - a.count)
            .slice(0, limit);
    },

    technicians: async (from, to, preloaded) => {
        const [users, orders] = await Promise.all([
            db.orm.public.Users.where({
                role: "TECHNICIAN",
                isActive: true,
            }).all(),
            preloaded ?? reportRepository.findOrders(from, to),
        ]);

        return users
            .map((user) => {
                const assigned = orders.filter((w) => w.assignedTo === user.id);

                const completed = assigned.filter((w) =>
                    ["COMPLETED", "CLOSED"].includes(w.status),
                );
                const open = assigned.filter((w) =>
                    ["ASSIGNED", "IN_PROGRESS", "ON_HOLD"].includes(w.status),
                );

                return {
                    id: user.id,
                    full_name: user.fullName,
                    completed: completed.length,
                    open: open.length,
                    labor_hours: completed.reduce(
                        (sum, w) => sum + Number(w.laborHours || 0),
                        0,
                    ),
                };
            })
            .sort(
                (a, b) =>
                    b.completed - a.completed ||
                    a.full_name.localeCompare(b.full_name),
            );
    },

    inventory: async () => {
        const parts = await db.orm.public.SpareParts.where({
            isActive: true,
        }).all();

        return {
            stock_value: parts.reduce(
                (sum, p) =>
                    sum + Number(p.quantityInStock) * Number(p.unitPrice || 0),
                0,
            ),
            items: parts.length,
            low_stock_items: parts.filter(
                (p) => Number(p.quantityInStock) <= Number(p.minStockLevel),
            ).length,
        };
    },

    topConsumedParts: async (from, to, limit) => {
        const transactions = await db.orm.public.InventoryTransactions.where(
            (t) => and(t.createdAt.gte(from), t.createdAt.lte(to)),
        ).all();

        const issued = transactions.filter(
            (t) => t.transactionType === "ISSUE",
        );

        const partIds = [...new Set(issued.map((t) => t.partId))];
        if (!partIds.length) return [];

        const parts = await db.orm.public.SpareParts.where((p) =>
            p.id.in(partIds),
        ).all();

        const partMap = new Map(parts.map((p) => [p.id, p]));
        const grouped = new Map();

        for (const transaction of issued) {
            const current = grouped.get(transaction.partId) || {
                quantity_issued: 0,
                cost: 0,
            };

            const quantity = -Number(transaction.quantity);
            const price = Number(
                partMap.get(transaction.partId)?.unitPrice || 0,
            );

            current.quantity_issued += quantity;
            current.cost += quantity * price;
            grouped.set(transaction.partId, current);
        }

        return [...grouped.entries()]
            .map(([id, data]) => {
                const part = partMap.get(id);
                return {
                    id,
                    part_code: part?.partCode,
                    name: part?.name,
                    unit: part?.unit,
                    ...data,
                };
            })
            .sort((a, b) => b.quantity_issued - a.quantity_issued)
            .slice(0, limit);
    },

    assetStatus: async () => {
        const assets = await db.orm.public.Assets.all();
        const counts = new Map();

        for (const asset of assets) {
            counts.set(asset.status, (counts.get(asset.status) || 0) + 1);
        }

        return [...counts.entries()]
            .map(([key, count]) => ({ key, count }))
            .sort((a, b) => b.count - a.count);
    },

    assetCount: async () => {
        const assets = await db.orm.public.Assets.where((a) =>
            a.status.neq("RETIRED"),
        ).all();

        return assets.length;
    },
};

export default reportRepository;
