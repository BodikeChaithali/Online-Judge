import fs from "fs";
import Submission from "../models/submissionModel.js";
import Problem from "../models/problemModel.js";
import { generateFile } from "../compiler/generateFile.js";
import { withSandbox } from "../compiler/executeCode.js";

const languageMap = { Java: "java", C: "c", CPP: "cpp", Python: "py" };

const SIGNALS = {
  6: "Program aborted (failed assertion or uncaught C++ exception)",
  8: "Arithmetic error, such as division by zero",
  11: "Segmentation fault (invalid memory access or deep recursion)",
};

const EXCEPTIONS = [
  "ZeroDivisionError", "IndexError", "KeyError", "ValueError", "TypeError",
  "NameError", "AttributeError", "RecursionError", "EOFError",
  "ModuleNotFoundError", "ArithmeticException", "NullPointerException",
  "ArrayIndexOutOfBoundsException", "StringIndexOutOfBoundsException",
  "NumberFormatException", "InputMismatchException",
  "NoSuchElementException", "StackOverflowError",
];

const describeRuntimeError = (result) => {
  const name = EXCEPTIONS.find((e) =>
    new RegExp(`\\b${e}\\b`).test(result.stderr),
  );
  if (name) return name;
  return SIGNALS[result.signal] || `Program exited with code ${result.exitCode}`;
};

const normalize = (text) =>
  text.replace(/\r\n/g, "\n").replace(/[ \t]+$/gm, "").trim();

export const createSubmission = async (req, res) => {
  try {
    const { problemId, problemTitle, language, code } = req.body;
    const submission = await Submission.create({
      userEmail: req.user.email,
      problemId,
      problemTitle,
      language,
      code,
      status: "Running",
      verdict: "Running",
    });

    evaluateSubmission(submission).catch((err) =>
      console.error("Could not save submission:", err),
    );

    return res.status(201).json(submission);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

async function evaluateSubmission(submission) {
  let jobDir = null;
  try {
    const problem = await Problem.findOne({ id: submission.problemId }).lean();
    if (!problem?.hiddenTests?.length) {
      throw new Error("Problem has no hidden tests");
    }

    submission.totalTests = problem.hiddenTests.length;
    submission.timeLimitMs = problem.timeLimitMs ?? 2000;
    submission.memoryLimitMb = problem.memoryLimitMb ?? 256;

    const language = languageMap[submission.language];
    const file = await generateFile(language, submission.code);
    jobDir = file.jobDir;

    const results = await withSandbox(
      {
        language,
        filePath: file.filePath,
        timeLimitMs: submission.timeLimitMs,
        memoryLimitMb: submission.memoryLimitMb,
      },
      async (run) => {
        const list = [];
        for (const [i, test] of problem.hiddenTests.entries()) {
          const r = await run(test.input);
          let status = r.status;
          if (status === "OK") {
            status =
              normalize(r.stdout) === normalize(test.output)
                ? "Accepted"
                : "Wrong Answer";
          }
          list.push({
            testNumber: i + 1,
            status,
            timeMs: r.timeMs,
            memoryKb: r.memoryKb,
            message: status === "Runtime Error" ? describeRuntimeError(r) : "",
          });
        }
        return list;
      },
    );

    const failed = results.find((r) => r.status !== "Accepted");

    submission.testResults = results;
    submission.passedTests = results.filter((r) => r.status === "Accepted").length;
    submission.runtimeMs = Math.max(...results.map((r) => r.timeMs));
    submission.totalTimeMs = results.reduce((sum, r) => sum + r.timeMs, 0);
    submission.memoryKb = Math.max(...results.map((r) => r.memoryKb || 0));
    submission.status = failed ? failed.status : "Accepted";
    submission.verdict = failed
      ? `${failed.status} on test ${failed.testNumber}`
      : "Accepted";
    submission.errorMessage = failed?.message || "";
  } catch (error) {
    const message = error.message || "";
    if (error.compilation || message.includes("public class Main")) {
      submission.status = "Compilation Error";
      submission.errorMessage = message;
    } else if (message === "Memory Limit Exceeded") {
      submission.status = "Memory Limit Exceeded";
    } else {
      console.error("Judging failed:", error);
      submission.status = "Internal Error";
      submission.errorMessage = "The judge failed. Please submit again.";
    }
    submission.verdict = submission.status;
  } finally {
    if (jobDir) fs.rmSync(jobDir, { recursive: true, force: true });
  }

  await submission.save();
}

export const getProblemSubmissions = async (req, res) => {
  try {
    const { problemId } = req.params;
    const submissions = await Submission.find({
      problemId,
      userEmail: req.user.email,
    }).sort({
      createdAt: -1,
    });
    res.json(submissions);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

export const getSubmission = async (req, res) => {
  try {
    const submission = await Submission.findOne({
      _id: req.params.id,
      userEmail: req.user.email,
    });

    if (!submission) {
      return res.status(404).json({
        message: "Submission not found",
      });
    }

    res.json(submission);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};
