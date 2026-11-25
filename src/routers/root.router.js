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
rootRouter.use("/", dashboardRouter); // done
rootRouter.use("/users", userRouter); //done
rootRouter.use("/specialties", specialtiesRouter); //done
rootRouter.use("/work-shifts", workShiftRouter); //done
rootRouter.use("/locations", locationRouter); //done
rootRouter.use("/failure-codes", failureCodeRouter); //done
rootRouter.use("/assets", assetRouter); // done
rootRouter.use("/work-orders", workOrderRouter); //done
rootRouter.use("/inventory", inventoryRouter); //done
rootRouter.use("/schedules", scheduleRouter); // done
rootRouter.use("/iot", telemetryRouter); //done
rootRouter.use("/reports", reportRouter); // no review
rootRouter.use("/audit-logs", auditRouter); //done
rootRouter.use("/notifications", notificationRouter); //done
rootRouter.use("/uploads", uploadRouter); //done

export default rootRouter;
