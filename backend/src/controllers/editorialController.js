import { GoogleGenAI } from "@google/genai";
import { Editorial, AiExplanation } from "../models/editorialModel.js";
import Problem from "../models/problemModel.js";
import Submission from "../models/submissionModel.js";

const MODELS = ["gemini-3.5-flash", "gemini-3.5-flash-lite"];

const FAILED = [
  "Wrong Answer",
  "Time Limit Exceeded",
  "Memory Limit Exceeded",
  "Output Limit Exceeded",
  "Runtime Error",
];

const REASONS = {
  400: "Gemini rejected the request. Check GEMINI_API_KEY in backend/.env.",
  401: "The Gemini API key is invalid.",
  403: "This Gemini API key does not have access.",
  404: "The Gemini model was not found.",
  429: "The Gemini quota is used up. Try again later.",
  503: "Gemini is busy. Try again in a few minutes.",
};

const getAccess = async (userEmail, problemId) => {
  const required = Number(process.env.EDITORIAL_UNLOCK_ATTEMPTS) || 3;
  const [solved, attempts] = await Promise.all([
    Submission.exists({ userEmail, problemId, status: "Accepted" }),
    Submission.countDocuments({
      userEmail,
      problemId,
      status: { $in: FAILED },
    }),
  ]);
  return {
    unlocked: Boolean(solved) || attempts >= required,
    attempts,
    required,
  };
};

// Sends the response itself and returns null when access is refused.
const loadUnlocked = async (req, res) => {
  const problemId = Number(req.params.problemId);
  if (!Number.isInteger(problemId)) {
    res.status(400).json({ message: "Invalid problem id" });
    return null;
  }

  const editorial = await Editorial.findOne({ problemId }).lean();
  if (!editorial) {
    res.status(404).json({ message: "No editorial has been published yet." });
    return null;
  }

  const access = await getAccess(req.user.email, problemId);
  if (!access.unlocked) {
    res.json({ locked: true, ...access });
    return null;
  }
  return editorial;
};

const generateText = async (prompt) => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  let lastError;

  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });
      const text = response.text?.trim();
      if (text) return text;
      lastError = new Error("Empty AI response");
    } catch (error) {
      console.error(`Gemini ${model} failed:`, error.status, error.message);
      lastError = error;
      if (![404, 429, 500, 503].includes(error.status)) break;
    }
  }
  throw lastError;
};

export const getEditorial = async (req, res) => {
  try {
    const editorial = await loadUnlocked(req, res);
    if (editorial) res.json({ locked: false, editorial });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load the editorial" });
  }
};

export const explainEditorial = async (req, res) => {
  try {
    const editorial = await loadUnlocked(req, res);
    if (!editorial) return;

    const { problemId, updatedAt } = editorial;
    const cached = await AiExplanation.findOne({ problemId }).lean();
    if (cached?.editorialUpdatedAt.getTime() === updatedAt.getTime()) {
      return res.json({ text: cached.text });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ message: "GEMINI_API_KEY is not set." });
    }

    const problem = await Problem.findOne({ id: problemId }).lean();
    const text = await generateText(
      `Explain this solution to a beginner in plain text without markdown.
Use a small worked example and stay under 300 words.

Problem: ${problem?.title}
${problem?.statement}

Approach: ${editorial.optimized}
Algorithm: ${editorial.algorithm}`,
    );

    await AiExplanation.updateOne(
      { problemId },
      { text, editorialUpdatedAt: updatedAt },
      { upsert: true },
    );
    res.json({ text });
  } catch (error) {
    console.error("AI explanation failed:", error);
    res.status(502).json({
      message:
        REASONS[error.status] ||
        "The AI explanation failed. Check the backend log.",
    });
  }
};