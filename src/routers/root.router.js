import express from "express";
import authRouter from "./auth.router.js";
import userRouter from "./user.router.js";
import locationRouter from "./location.router.js";
import assetRouter from "./asset.router.js";
import inventoryRouter from "./inventory.router.js";
import workOrderRouter from "./workOrder.router.js";
import scheduleRouter from "./schedule.router.js";
import telemetryRouter, { iotDeviceRouter } from "./telemetry.router.js";
import dashboardRouter from "./dashboard.router.js";
import reportRouter from "./report.router.js";
import auditRouter from "./audit.router.js";
import notificationRouter from "./notification.router.js";
import uploadRouter from "./upload.router.js";
import verifyToken from "../common/helpers/verify.helper.js";
import specialtiesRouter from "./specialties.router.js";
import workShiftRouter from "./workShift.router.js";
import failureCodeRouter from "./failureCode.router.js";

const rootRouter = express.Router();

rootRouter.use("/auth", authRouter);
rootRouter.use("/device", iotDeviceRouter); // thiết bị IoT gửi số đo bằng x-api-key //done

rootRouter.use(verifyToken);
rootRouter.use("/dashboard", dashboardRouter);
rootRouter.use("/users", userRouter);
rootRouter.use("/specialties", specialtiesRouter);
rootRouter.use("/work-shifts", workShiftRouter);
rootRouter.use("/locations", locationRouter);
rootRouter.use("/failure-codes", failureCodeRouter);
rootRouter.use("/assets", assetRouter);
rootRouter.use("/work-orders", workOrderRouter);
rootRouter.use("/inventory", inventoryRouter);
rootRouter.use("/schedules", scheduleRouter);
rootRouter.use("/iot", telemetryRouter);
rootRouter.use("/reports", reportRouter);
rootRouter.use("/audit-logs", auditRouter);
rootRouter.use("/notifications", notificationRouter);
rootRouter.use("/uploads", uploadRouter);

export default rootRouter;
