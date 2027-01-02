import mongoose from "mongoose";

const text = { type: String, required: true };

const editorialSchema = new mongoose.Schema(
  {
    problemId: { type: Number, required: true, unique: true },
    intuition: text,
    bruteForce: text,
    optimized: text,
    algorithm: text,
    timeComplexity: text,
    spaceComplexity: text,
    solutions: { Java: String, C: String, CPP: String, Python: String },
  },
  { timestamps: true },
);

const aiExplanationSchema = new mongoose.Schema(
  {
    problemId: { type: Number, required: true, unique: true },
    text,
    editorialUpdatedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

export const Editorial = mongoose.model("Editorial", editorialSchema);
export const AiExplanation = mongoose.model("AiExplanation", aiExplanationSchema);