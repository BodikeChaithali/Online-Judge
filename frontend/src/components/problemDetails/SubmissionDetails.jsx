const memory = (kb) => (kb ? `${(kb / 1024).toFixed(1)} MB` : "-");
const color = (status) => (status === "Accepted" ? "#16a34a" : "#dc2626");

export default function SubmissionDetails({ submission }) {
  const s = submission;
  const tests = s.testResults || [];

  return (
    <div className="submission-details">
      <p>
        <strong>Verdict:</strong> {s.verdict || s.status}
      </p>
      {s._id && (
        <p>
          <strong>Submission ID:</strong> {s._id}
        </p>
      )}
      {tests.length > 0 && (
        <>
          <p>
            <strong>Passed:</strong> {s.passedTests} / {s.totalTests}
          </p>
          <p>
            <strong>Max time:</strong> {s.runtimeMs} ms (total {s.totalTimeMs} ms)
          </p>
          <p>
            <strong>Peak memory:</strong> {memory(s.memoryKb)} / {s.memoryLimitMb} MB
          </p>
        </>
      )}
      {s.errorMessage && <pre className="judge-error">{s.errorMessage}</pre>}
      {tests.length > 0 && (
        <table className="test-table">
          <thead>
            <tr>
              <th>Test</th>
              <th>Verdict</th>
              <th>Time</th>
              <th>Memory</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.testNumber}>
                <td>{t.testNumber}</td>
                <td style={{ color: color(t.status) }}>
                  {t.status}
                  {t.message && `: ${t.message}`}
                </td>
                <td>{t.timeMs} ms</td>
                <td>{memory(t.memoryKb)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}