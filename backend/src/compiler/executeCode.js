import fs from "fs";
import { createSandboxContainer } from "./containerManager.js";
import { uploadFiles } from "./uploadFiles.js";
import { execCommand } from "./execCommand.js";

const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT_CONTAINERS) || 3;
const COMPILE_TIMEOUT_MS = 15000;
const RUNNER = new URL("./runner.py", import.meta.url);

let active = 0;
const waiting = [];

const acquire = () =>
  new Promise((resolve) => {
    if (active < MAX_CONCURRENT) {
      active++;
      resolve();
    } else {
      waiting.push(resolve);
    }
  });

const release = () => {
  const next = waiting.shift();
  if (next) next();
  else active--;
};

const LANGUAGES = {
  c: {
    file: "code.c",
    compile: ["gcc", "code.c", "-O2", "-o", "main", "-lm"],
    run: () => ["./main"],
    timeFactor: 1,
  },
  cpp: {
    file: "code.cpp",
    compile: ["g++", "code.cpp", "-O2", "-std=c++17", "-o", "main"],
    run: () => ["./main"],
    timeFactor: 1,
  },
  java: {
    file: "Main.java",
    compile: ["javac", "Main.java"],
    run: (mb) => ["java", `-Xmx${mb}m`, "-Xss64m", "-XX:+UseSerialGC", "Main"],
    timeFactor: 2,
  },
  py: {
    file: "code.py",
    compile: ["python3", "-m", "py_compile", "code.py"],
    run: () => ["python3", "code.py"],
    timeFactor: 2,
  },
};

const classify = (r, language, memoryLimitMb) => {
  // The JVM uses memory of its own on top of the heap.
  const maxKb = (memoryLimitMb + (language === "java" ? 128 : 0)) * 1024;
  const outOfMemory =
    r.exitCode !== 0 &&
    /MemoryError|OutOfMemoryError|std::bad_alloc/.test(r.stderr);

  if (r.outputExceeded || r.signal === 25) return "Output Limit Exceeded";
  if (outOfMemory || r.memoryKb > maxKb) return "Memory Limit Exceeded";
  if (r.timedOut) return "Time Limit Exceeded";
  if (r.signal === 9 || r.exitCode === 137) return "Memory Limit Exceeded";
  if (r.exitCode !== 0) return "Runtime Error";
  return "OK";
};

// Compiles once, then gives the callback a function that runs one input.
export const withSandbox = async (
  { language, filePath, timeLimitMs = 2000, memoryLimitMb = 256 },
  callback,
) => {
  const config = LANGUAGES[language];
  if (!config) throw new Error("Unsupported language");

  await acquire();
  let container;
  try {
    container = await createSandboxContainer(memoryLimitMb);
    const runner = { name: "runner.py", content: await fs.promises.readFile(RUNNER) };

    const invoke = async (phase, limitMs, command) => {
      const raw = await execCommand(
        container,
        ["python3", "runner.py", phase, String(limitMs), ...command],
        limitMs + 10000,
      );
      return JSON.parse(raw);
    };

    await uploadFiles(container, [runner, { name: config.file, path: filePath }]);
    const compiled = await invoke("compile", COMPILE_TIMEOUT_MS, config.compile);

    if (compiled.exitCode !== 0 || compiled.timedOut) {
      const error = new Error(
        compiled.timedOut
          ? "Compilation Error: compiling took too long"
          : `Compilation Error:\n${compiled.stderr}`,
      );
      error.compilation = true;
      throw error;
    }

    const run = async (input) => {
      // The runner is uploaded again in case the last test changed it.
      await uploadFiles(container, [runner, { name: "input.txt", content: input || "" }]);
      const result = await invoke(
        "run",
        timeLimitMs * config.timeFactor,
        config.run(memoryLimitMb),
      );
      return { ...result, status: classify(result, language, memoryLimitMb) };
    };

    return await callback(run);
  } finally {
    await container?.remove({ force: true }).catch(() => {});
    release();
  }
};

// Used by the Run button (compilerController.js needs no changes).
export const executeCode = (language, filePath, input = "") =>
  withSandbox({ language, filePath, timeLimitMs: 5000 }, async (run) => {
    const result = await run(input);
    if (result.status === "OK") return result.stdout.trim();
    if (result.status === "Runtime Error") {
      throw new Error(result.stderr.trim() || "Runtime Error");
    }
    throw new Error(result.status);
  });
  