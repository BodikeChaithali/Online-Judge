import { Writable } from "stream";

const MAX_BYTES = 10 * 1024 * 1024;

export const execCommand = async (container, cmd, timeoutMs) => {
  const exec = await container.exec({
    Cmd: cmd,
    AttachStdout: true,
    AttachStderr: true,
  });
  const stream = await exec.start({});

  const chunks = [];
  let size = 0;
  const writable = new Writable({
    write(chunk, encoding, callback) {
      size += chunk.length;
      if (size <= MAX_BYTES) chunks.push(chunk);
      callback();
    },
  });
  container.modem.demuxStream(stream, writable, writable);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      stream.destroy();
      reject(new Error("Internal Error"));
    }, timeoutMs);

    stream.on("end", async () => {
      clearTimeout(timer);
      try {
        const { ExitCode } = await exec.inspect();
        if (ExitCode === 137) return reject(new Error("Memory Limit Exceeded"));
        if (ExitCode !== 0) return reject(new Error("Internal Error"));
        resolve(Buffer.concat(chunks).toString());
      } catch (err) {
        reject(err);
      }
    });
    stream.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
};
