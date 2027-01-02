import express from "express";
import rateLimit from "express-rate-limit";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  getEditorial,
  explainEditorial,
} from "../controllers/editorialController.js";

const router = express.Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.user.email,
  message: { message: "Too many requests. Please wait a minute." },
});

router.get("/api/editorials/:problemId", authMiddleware, getEditorial);
router.post(
  "/api/editorials/:problemId/ai-explanation",
  authMiddleware,
  aiLimiter,
  explainEditorial,
);

export default router;