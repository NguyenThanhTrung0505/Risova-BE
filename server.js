import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import rootRouter from "./src/routers/root.router.js";
import cors from "cors";
import "dotenv/config";
import errorHandler from "./src/common/helpers/error.helper.js";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./swagger.js";

BigInt.prototype.toJSON = function () {
    return this.toString();
};

const app = express();
const port = process.env.PORT || 3000;

if (process.env.TRUST_PROXY)
    app.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);
app.use(helmet());
app.use(
    cors({
        origin: process.env.API_FE,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        credentials: true,
    }),
);

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3000,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        status: "error",
        statusCode: 429,
        message: "Quá nhiều yêu cầu, vui lòng thử lại sau",
    },
});
app.use(limiter);
app.use(morgan("dev"));
app.use(express.json());
app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
        swaggerOptions: {
            tagsSorter: (a, b) => {
                const order = [
                    "Auth",
                    "Users",
                    "Specialties",
                    "WorkShifts",
                    "Notifications",
                    "Dashboard",
                    "Iot",
                    "Assets",
                    "FailureCodes",
                    "Upload",
                    "Locations",
                    "WorkOrders",
                    "Schedules",
                    "Inventory",
                    "Reports",
                    "AuditLogs",
                    "Device",
                ];

                const indexA = order.indexOf(a);
                const indexB = order.indexOf(b);

                return (
                    (indexA === -1 ? Infinity : indexA) -
                    (indexB === -1 ? Infinity : indexB)
                );
            },
        },
    }),
);

app.use("/api", rootRouter);
app.use(errorHandler);

app.listen(port, () => {
    console.log(`Risova CMMS Server running on port ${port}`);
});
