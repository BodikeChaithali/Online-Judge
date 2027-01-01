import docker from "./docker.js";

export const createSandboxContainer = async (memoryLimitMb = 256) => {
  // Headroom above the problem limit so that overuse can be measured.
  const bytes = (memoryLimitMb + 256) * 1024 * 1024;

  const container = await docker.createContainer({
    Image: "onlinejudge-sandbox",
    Tty: false,
    WorkingDir: "/code",
    Cmd: ["sleep", "900"],
    HostConfig: {
      NetworkMode: "none",
      Memory: bytes,
      MemorySwap: bytes,
      NanoCpus: 1_000_000_000,
      PidsLimit: 100,
      CapDrop: ["ALL"],
      AutoRemove: true,
      Tmpfs: { "/tmp": "size=64m" },
    },
  });

  await container.start();
  return container;
};
