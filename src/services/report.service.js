import reportRepository from "../repository/report.repository.js";

const reportService = {
    overview: async ({ from, to }) => {
        const now = new Date();
        // Mặc định: đầu tháng đến hiện tại
        const start = from
            ? new Date(from)
            : new Date(now.getFullYear(), now.getMonth(), 1);

        const end = to ? new Date(`${to}T23:59:59.999`) : now;

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime()) ||
            start > end
        ) {
            throw new Error("Khoảng thời gian không hợp lệ");
        }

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
            reportRepository.summary(start, end),
            reportRepository.pmCompliance(start, end),
            reportRepository.downtime(start, end),
            reportRepository.topDowntimeAssets(start, end, 5),
            reportRepository.topFailureCodes(start, end, 5),
            reportRepository.technicians(start, end),
            reportRepository.inventory(),
            reportRepository.topConsumedParts(start, end, 5),
            reportRepository.assetStatus(),
            reportRepository.assetCount(),
            reportRepository.monthly(end),
            reportRepository.groupBy("status", start, end),
            reportRepository.groupBy("type", start, end),
            reportRepository.groupBy("priority", start, end),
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
            throw new Error("Loại thống kê không hợp lệ");
        }

        const start = new Date(from);
        const end = new Date(`${to}T23:59:59.999`);

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime()) ||
            start > end
        ) {
            throw new Error("Khoảng thời gian không hợp lệ");
        }

        return reportRepository.groupBy(selectedColumn, start, end);
    },
};

export default reportService;
