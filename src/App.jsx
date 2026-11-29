import { useState } from 'react';
import bank from './question_bank.json';
import failed from './failed_questions.json';

const allQuestions = bank.questions;
const failedIds = new Set(failed.failedQuestionIds);
const failedQuestions = allQuestions.filter((q) => failedIds.has(q.id));

const MODES = [
  { id: 'full', label: `Full exam (${allQuestions.length})`, questions: allQuestions },
  { id: 'retake', label: `Failed retake (${failedQuestions.length})`, questions: failedQuestions },
];

const modeFromHash = () => (window.location.hash === '#retake' ? 'retake' : 'full');

// Lines like "a) ...", "a. ..." or Access Control rules ("table.field3 read ...")
// are supporting detail, not the question itself.
const STATEMENT_LINE = /^([a-z][.)]\s|table\.)/;

function QuestionText({ text }) {
  return (
    <div className="q-text">
      {text.split('\n').map((line, i) => (
        <div key={i} className={STATEMENT_LINE.test(line) ? 'q-statement' : undefined}>
          {line || ' '}
        </div>
      ))}
    </div>
  );
}

const sameKeys = (a, b) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

export default function App() {
  const [mode, setMode] = useState(modeFromHash);

  const switchMode = (id) => {
    setMode(id);
    window.location.hash = id === 'retake' ? 'retake' : '';
  };

  // Both exams stay mounted so switching modes keeps each one's progress.
  return (
    <>
      <nav className="container mode-nav">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={mode === m.id ? 'btn small primary' : 'btn small'}
            onClick={() => switchMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </nav>
      {MODES.map((m) => (
        <div key={m.id} hidden={mode !== m.id}>
          <Exam questions={m.questions} subtitle={m.id === 'retake' ? 'Failed questions retake' : null} />
        </div>
      ))}
    </>
  );
}

function Exam({ questions, subtitle }) {
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState([]); // selection for an unanswered question
  const [answers, setAnswers] = useState({}); // question id -> { chosen, correct }
  const [finished, setFinished] = useState(false);
  const [jumpTo, setJumpTo] = useState('');

  const question = questions[index];
  const required = question.answer.length;
  const isLast = index === questions.length - 1;
  const result = answers[question.id];
  const submitted = Boolean(result);
  const selected = submitted ? result.chosen : draft;
  const answeredCount = Object.keys(answers).length;

  const toggleOption = (key) => {
    if (submitted) return;
    if (required === 1) {
      setDraft([key]);
      return;
    }
    setDraft((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= required) return prev;
      return [...prev, key];
    });
  };

  const submit = () => {
    const correct = sameKeys(draft, question.answer);
    setAnswers((prev) => ({ ...prev, [question.id]: { chosen: draft, correct } }));
  };

  const goTo = (newIndex) => {
    setIndex(newIndex);
    setDraft([]);
  };

  const next = () => {
    if (isLast) {
      setFinished(true);
      return;
    }
    goTo(index + 1);
  };

  const jump = (e) => {
    e.preventDefault();
    const target = questions.findIndex((q) => q.id === Number(jumpTo));
    if (target !== -1) {
      goTo(target);
      setJumpTo('');
    }
  };

  const restart = () => {
    goTo(0);
    setAnswers({});
    setFinished(false);
  };

  if (finished) {
    const results = questions
      .filter((q) => answers[q.id])
      .map((q) => ({ question: q, ...answers[q.id] }));
    return <Summary results={results} total={questions.length} onRestart={restart} />;
  }

  const optionClass = (key) => {
    const isSelected = selected.includes(key);
    const isAnswer = question.answer.includes(key);
    if (!submitted) return isSelected ? 'option selected' : 'option';
    if (isSelected) return isAnswer ? 'option correct' : 'option wrong';
    return isAnswer ? 'option missed' : 'option';
  };

  const firstId = questions[0].id;
  const lastId = questions[questions.length - 1].id;
  const jumpValid = questions.some((q) => q.id === Number(jumpTo));
  const contiguous = lastId - firstId + 1 === questions.length;
  const listId = `jump-ids-${firstId}-${questions.length}`;

  return (
    <div className="container">
      <header>
        <h1>{bank.exam}</h1>
        {subtitle && <div className="subtitle">{subtitle}</div>}
        <div className="header-row">
          <div className="progress-text">
            Question {index + 1} of {questions.length} · {answeredCount} answered
          </div>
          <form className="jump" onSubmit={jump}>
            <label htmlFor={`jump-input-${listId}`}>Go to question</label>
            <input
              id={`jump-input-${listId}`}
              type="number"
              min={firstId}
              max={lastId}
              placeholder={contiguous ? `${firstId}-${lastId}` : 'id'}
              list={contiguous ? undefined : listId}
              value={jumpTo}
              onChange={(e) => setJumpTo(e.target.value)}
            />
            {!contiguous && (
              <datalist id={listId}>
                {questions.map((q) => (
                  <option key={q.id} value={q.id} />
                ))}
              </datalist>
            )}
            <button type="submit" className="btn small" disabled={!jumpValid}>
              Go
            </button>
          </form>
        </div>
        <div className="progress-bar">
          <div style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
        </div>
      </header>

      <main className="card">
        <div className="q-number">Question #{question.id}</div>
        <QuestionText text={question.question} />
        <p className="hint">
          {required === 1
            ? 'Select one answer.'
            : `Select ${required} answers (${selected.length}/${required} selected).`}
        </p>

        <ul className="options">
          {question.options.map((opt) => (
            <li key={opt.key}>
              <button
                type="button"
                className={optionClass(opt.key)}
                onClick={() => toggleOption(opt.key)}
                disabled={submitted}
              >
                <span className="key">{opt.key}</span>
                <span>{opt.text}</span>
              </button>
            </li>
          ))}
        </ul>

        {result && (
          <div className={result.correct ? 'feedback ok' : 'feedback bad'}>
            {result.correct
              ? 'Correct!'
              : `Incorrect. Correct answer: ${question.answer.join(', ')}`}
          </div>
        )}

        <div className="actions">
          <button
            type="button"
            className="btn primary"
            onClick={submit}
            disabled={submitted || selected.length !== required}
          >
            Submit
          </button>
          <button type="button" className="btn" onClick={next} disabled={!submitted}>
            {isLast ? 'Finish' : 'Next'}
          </button>
        </div>
      </main>
    </div>
  );
}

function Summary({ results, total, onRestart }) {
  const correctCount = results.filter((r) => r.correct).length;
  const wrong = results.filter((r) => !r.correct);
  const percent = results.length ? Math.round((correctCount / results.length) * 100) : 0;

  return (
    <div className="container">
      <header>
        <h1>Results</h1>
        <div className="progress-text">
          {results.length} of {total} questions answered
        </div>
      </header>
      <main className="card">
        <div className="score">
          <div className="score-box ok">
            <strong>{correctCount}</strong>
            <span>Correct</span>
          </div>
          <div className="score-box bad">
            <strong>{wrong.length}</strong>
            <span>Wrong</span>
          </div>
          <div className="score-box">
            <strong>{percent}%</strong>
            <span>Score</span>
          </div>
        </div>

        {wrong.length > 0 && (
          <>
            <h2>Questions answered incorrectly</h2>
            <ol className="wrong-list">
              {wrong.map(({ question, chosen }) => (
                <li key={question.id}>
                  <div className="q-number">Question #{question.id}</div>
                  <QuestionText text={question.question} />
                  <ul className="review-options">
                    {question.options.map((opt) => {
                      const isAnswer = question.answer.includes(opt.key);
                      const isChosen = chosen.includes(opt.key);
                      let cls = '';
                      if (isAnswer) cls = 'review-correct';
                      else if (isChosen) cls = 'review-wrong';
                      return (
                        <li key={opt.key} className={cls}>
                          <span className="key">{opt.key}</span> {opt.text}
                          {isChosen && <em> (your answer)</em>}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          </>
        )}

        <div className="actions">
          <button type="button" className="btn primary" onClick={onRestart}>
            Restart
          </button>
        </div>
      </main>
    </div>
  );
}
