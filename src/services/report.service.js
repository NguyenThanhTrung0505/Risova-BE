import reportRepository from "../repository/report.repository.js";
import { AppError } from "../common/helpers/error.helper.js";

const TZ = process.env.REPORT_TZ_OFFSET || "+07:00";
const parseRange = ({ from, to }) => {
    const now = new Date();
    const start = from
        ? new Date(
              /^\d{4}-\d{2}-\d{2}$/.test(from)
                  ? `${from}T00:00:00.000${TZ}`
                  : from,
          )
        : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = to ? new Date(`${to}T23:59:59.999${TZ}`) : now;
    if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        start > end
    ) {
        throw new AppError("Khoảng thời gian không hợp lệ", 400);
    }
    return { start, end };
};

const reportService = {
    overview: async ({ from, to }) => {
        const { start, end } = parseRange({ from, to });
        const orders = await reportRepository.findOrders(start, end);
        const [
            summary,
            pm,
            downtime,
            topAssets,
            topFailureCodes,
            technicians,
            inventory,
            topConsumedParts,
            assetStatus,
            totalAssets,
            monthly,
            byStatus,
            byType,
            byPriority,
        ] = await Promise.all([
            reportRepository.summary(start, end, orders),
            reportRepository.pmCompliance(start, end, orders),
            reportRepository.downtime(start, end),
            reportRepository.topDowntimeAssets(start, end, 5),
            reportRepository.topFailureCodes(start, end, 5, orders),
            reportRepository.technicians(start, end, orders),
            reportRepository.inventory(),
            reportRepository.topConsumedParts(start, end, 5),
            reportRepository.assetStatus(),
            reportRepository.assetCount(),
            reportRepository.monthly(end),
            reportRepository.groupBy("status", start, end, orders),
            reportRepository.groupBy("type", start, end, orders),
            reportRepository.groupBy("priority", start, end, orders),
        ]);

        const planned = pm.planned || 0;
        const done = pm.done || 0;
        const onTime = pm.on_time || 0;

        return {
            period: {
                from: start,
                to: end,
            },

            summary: {
                ...summary,
                labor_hours: Number(summary.labor_hours),
                actual_cost: Number(summary.actual_cost),
                estimated_cost: Number(summary.estimated_cost),
            },

            pmCompliance: {
                planned,
                done,
                onTime,
                completionRate: planned
                    ? Number(((done / planned) * 100).toFixed(1))
                    : 0,
                onTimeRate: done
                    ? Number(((onTime / done) * 100).toFixed(1))
                    : 0,
            },

            downtime: {
                totalHours: downtime.total_hours,
                events: downtime.events,
                topAssets,
            },

            failures: {
                total: summary.failures,
                topFailureCodes,
            },

            technicians,

            inventory: {
                ...inventory,
                topConsumedParts,
            },

            assets: {
                total: totalAssets,
                status: assetStatus,
            },

            monthly,

            workOrderBreakdown: {
                byStatus,
                byType,
                byPriority,
            },
        };
    },

    groupBy: async ({ column, from, to }) => {
        const allowedColumns = {
            status: "status",
            type: "type",
            priority: "priority",
        };
        const selectedColumn = allowedColumns[column];
        if (!selectedColumn) {
            throw new AppError("Loại thống kê không hợp lệ", 400);
        }
        const { start, end } = parseRange({ from, to });
        return reportRepository.groupBy(selectedColumn, start, end);
    },
};

export default reportService;
