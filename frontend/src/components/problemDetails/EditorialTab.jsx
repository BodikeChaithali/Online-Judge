import { useEffect, useState } from "react";
import {
  getEditorial,
  getAiExplanation,
} from "../../services/editorialService";
import "../../pages/css/Editorial.css";

const LANGUAGES = { CPP: "C++", C: "C", Java: "Java", Python: "Python" };

// Splits on new lines, or before "2. Word" when the steps are on one line.
const toSteps = (text = "") =>
  text
    .split(/\n+|\s+(?=\d+\.\s+[A-Z])/)
    .map((step) => step.replace(/^\d+\.\s*/, "").trim())
    .filter(Boolean);

export default function EditorialTab({ problemId, user, language, refreshKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [lang, setLang] = useState(LANGUAGES[language] ? language : "CPP");
  const [ai, setAi] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setError("");
    getEditorial(problemId)
      .then((result) => !cancelled && setData(result))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [problemId, user, refreshKey]);

  const explain = async () => {
    setAiLoading(true);
    setAiError("");
    try {
      setAi((await getAiExplanation(problemId)).text);
    } catch (err) {
      setAiError(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const message = (title, body) => (
    <div className="empty-review">
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );

  if (!user) return message("Login Required", "Login to view the editorial.");
  if (error) return message("Editorial", error);
  if (!data) return message("Loading...", "");
  if (data.locked) {
    return message(
      "🔒 Editorial Locked",
      `Solve this problem, or make ${data.required} attempts (${data.attempts}/${data.required} so far).`,
    );
  }

  const { editorial } = data;

  return (
    <div className="editorial">
      <h2>Official Editorial</h2>

      <section className="editorial-card">
        <h3>Intuition</h3>
        <p>{editorial.intuition}</p>
      </section>

      <section className="editorial-card">
        <h3>Brute-force approach</h3>
        <p>{editorial.bruteForce}</p>
      </section>

      <section className="editorial-card">
        <h3>Optimized approach</h3>
        <p>{editorial.optimized}</p>
      </section>

      <section className="editorial-card">
        <h3>Algorithm</h3>
        <ol>
          {toSteps(editorial.algorithm).map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="editorial-card">
        <h3>Complexity</h3>
        <p>Time: {editorial.timeComplexity}</p>
        <p>Space: {editorial.spaceComplexity}</p>
      </section>

      <section className="editorial-card">
        <div className="editorial-head">
          <h3>Reference solution</h3>
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            {Object.entries(LANGUAGES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <pre>
          <code>{editorial.solutions?.[lang]}</code>
        </pre>
      </section>

      <section className="editorial-card editorial-ai">
        <h3>AI explanation</h3>
        <p className="editorial-note">
          AI-generated, not part of the official editorial. It may contain
          mistakes.
        </p>
        {ai ? (
          <p>{ai}</p>
        ) : (
          <button
            className="editorial-button"
            onClick={explain}
            disabled={aiLoading}
          >
            {aiLoading ? "Generating..." : "Explain with AI"}
          </button>
        )}
        {aiError && <p className="editorial-error">{aiError}</p>}
      </section>
    </div>
  );
}