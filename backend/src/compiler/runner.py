import ctypes, json, os, re, resource, signal, subprocess, sys, time

OUTPUT_LIMIT = 1024 * 1024
OUT, ERR, MEM = "/tmp/stdout.txt", "/tmp/stderr.txt", "/tmp/memory.txt"


def limit_output():
    resource.setrlimit(resource.RLIMIT_FSIZE, (OUTPUT_LIMIT + 1,) * 2)


def read(path, size):
    try:
        with open(path, "rb") as f:
            return f.read(size).decode("utf-8", "replace")
    except OSError:
        return ""


def main():
    phase, limit_ms, cmd = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
    # Stops the judged program from writing into this process's stdout.
    ctypes.CDLL(None).prctl(4, 0, 0, 0, 0)
    for path in (OUT, ERR, MEM):
        if os.path.exists(path):
            os.remove(path)

    stdin = open("input.txt" if phase == "run" else os.devnull, "rb")
    timed_out = False
    with open(OUT, "wb") as out, open(ERR, "wb") as err:
        start = time.perf_counter()
        proc = subprocess.Popen(
            ["/usr/bin/time", "-o", MEM, "-f", "%M"] + cmd,
            stdin=stdin, stdout=out, stderr=err, start_new_session=True,
            preexec_fn=limit_output if phase == "run" else None,
        )
        try:
            proc.wait(timeout=limit_ms / 1000)
        except subprocess.TimeoutExpired:
            timed_out = True
        elapsed = int((time.perf_counter() - start) * 1000)
        try:
            os.killpg(proc.pid, signal.SIGKILL)  # also removes leftover children
        except ProcessLookupError:
            pass
        proc.wait()

    report = read(MEM, 4096)
    killed = re.search(r"terminated by signal (\d+)", report)
    lines = report.split()
    memory = int(lines[-1]) if lines and lines[-1].isdigit() else None
    size = os.path.getsize(OUT)

    if phase == "compile":
        stderr = read(ERR, 8000)  # the first compiler error matters most
    else:
        with open(ERR, "rb") as f:
            f.seek(max(0, os.path.getsize(ERR) - 8000))
            stderr = f.read().decode("utf-8", "replace")

    print(json.dumps({
        "exitCode": proc.returncode,
        "signal": int(killed.group(1)) if killed else None,
        "timedOut": timed_out,
        "timeMs": elapsed,
        "memoryKb": memory,
        "stdout": read(OUT, OUTPUT_LIMIT),
        "stderr": stderr,
        "outputExceeded": size > OUTPUT_LIMIT,
    }))


main()