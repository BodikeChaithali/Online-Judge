import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema(
  {
    userEmail: {
      type: String,
      required: true,
    },
    problemId: {
      type: Number,
      required: true,
    },
    problemTitle: {
      type: String,
      required: true,
    },
    language: {
      type: String,
      required: true,
    },
    code: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: [
        "Pending",
        "Running",
        "Accepted",
        "Wrong Answer",
        "Compilation Error",
        "Runtime Error",
        "Time Limit Exceeded",
        "Memory Limit Exceeded",
        "Internal Error",
        "Output Limit Exceeded",
      ],
      default: "Pending",
    },
    verdict: {
      type: String,
      default: "",
    },
    passedTests: { type: Number, default: 0 },
    totalTests: { type: Number, default: 0 },
    runtimeMs: Number,
    totalTimeMs: Number,
    memoryKb: Number,
    timeLimitMs: Number,
    memoryLimitMb: Number,
    errorMessage: { type: String, default: "" },
    testResults: [
      {
        _id: false,
        testNumber: Number,
        status: String,
        timeMs: Number,
        memoryKb: Number,
        message: String,
      },
    ],
  },
  
  {
    timestamps: true,
  },
);

export default mongoose.model("Submission", submissionSchema);
