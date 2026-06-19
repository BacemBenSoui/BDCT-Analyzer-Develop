import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import adminRouter from "./admin";
import sessionsRouter from "./sessions";
import indicatorsRouter from "./indicators";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/admin", adminRouter);
router.use("/sessions", sessionsRouter);
router.use("/indicators", indicatorsRouter);
router.use("/dashboard", dashboardRouter);

export default router;
