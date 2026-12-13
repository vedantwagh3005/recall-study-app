const STORAGE_KEY = "recall.quizzes.v1";
const root = document.querySelector("#app");

const state = {
  quizzes: loadQuizzes(),
  screen: "library",
  draft: { subject: "", text: "", questions: [], filename: "", inputMode: "question" },
  toast: "",
  toastTimer: null,
};

function loadQuizzes() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function switchFormat(mode) {
  syncDraft();
  state.draft.inputMode = mode;
  render();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Offline app caching is unavailable:", error);
    });
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.quizzes));
    return true;
  } catch {
    showToast("Couldn't save. Your browser storage may be full.");
    return false;
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function icon(name, size = 20) {
  const paths = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    upload: '<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1 2.5 2 1-2 1-1 2.5-1-2.5-2-1 2-1 1-2.5Z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h7"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
    close: '<path d="m18 6-12 12M6 6l12 12"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
}

function showToast(message) {
  state.toast = message;
  clearTimeout(state.toastTimer);
  render();
  state.toastTimer = setTimeout(() => {
    state.toast = "";
    render();
  }, 3000);
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(timestamp));
}

function progressFor(quiz) {
  return quiz.answers.filter((answer) => answer !== null).length;
}

function render() {
  root.innerHTML = `${state.screen === "library" ? libraryView()
    : state.screen === "create" ? createView()
    : state.screen === "review" ? reviewView()
    : state.screen === "play" ? playView()
    : resultView()}${state.toast ? `<div class="toast" role="status">${escapeHtml(state.toast)}</div>` : ""}`;
  bindEvents();
}

function libraryView() {
  const quizzes = [...state.quizzes].sort((a, b) => b.updatedAt - a.updatedAt);
  const totalQuestions = quizzes.reduce((sum, quiz) => sum + quiz.questions.length, 0);
  return `<main class="shell">
    <header class="topbar"><a class="brand" href="#" data-action="home"><span class="brand-mark">r</span> recall</a><span class="privacy-chip">${icon("lock", 14)} Saved on this device</span></header>
    <section class="hero">
      <div class="hero-copy"><span class="eyebrow">YOUR PERSONAL STUDY SPACE</span><h1>Small steps.<br><span>Stronger recall.</span></h1><p>Turn your answer keys into focused practice, one question at a time.</p>
        <button class="button button-primary hero-button" data-action="new-quiz">${icon("plus", 18)} Create a quiz</button>
      </div>
      <div class="hero-art" aria-hidden="true"><div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div><div class="art-card"><span class="art-card-label">QUICK REVIEW</span><span class="art-question">What will you<br>remember today?</span><span class="art-answer"><span class="art-check">${icon("check", 14)}</span> One good question at a time</span></div><span class="art-dot dot-one"></span><span class="art-dot dot-two"></span><span class="art-spark">${icon("spark", 25)}</span></div>
    </section>
    <section class="library-section">
      <div class="section-heading"><div><span class="eyebrow">YOUR COLLECTION</span><h2>Study library <span class="count-pill">${quizzes.length}</span></h2></div><button class="button button-secondary desktop-create" data-action="new-quiz">${icon("plus", 17)} New quiz</button></div>
      ${quizzes.length ? `<div class="quiz-grid">${quizzes.map(quizCard).join("")}</div>` : emptyLibrary()}
      <div class="library-footnote">${icon("lock", 14)} Your quizzes and progress stay in this browser. Nothing is synced.</div>
    </section>
    <footer class="footer"><span>${icon("book", 15)} ${totalQuestions} question${totalQuestions === 1 ? "" : "s"} ready when you are</span><span>Private by design</span></footer>
  </main>`;
}

function quizCard(quiz) {
  const answered = progressFor(quiz);
  const percent = quiz.questions.length ? Math.round((answered / quiz.questions.length) * 100) : 0;
  const finished = answered === quiz.questions.length;
  const score = quiz.bestScore === null ? "" : `<span class="best-score">${icon("check", 13)} Best ${quiz.bestScore}/${quiz.questions.length}</span>`;
  return `<article class="quiz-card">
    <div class="card-top"><span class="subject-icon">${icon("book", 19)}</span><button class="icon-button delete-quiz" title="Delete ${escapeHtml(quiz.subject)} quiz" aria-label="Delete ${escapeHtml(quiz.subject)} quiz" data-action="delete-quiz" data-id="${quiz.id}">${icon("trash", 17)}</button></div>
    <h3>${escapeHtml(quiz.subject)}</h3><div class="card-meta"><span>${quiz.questions.length} questions</span><span class="meta-dot"></span><span>${formatDate(quiz.updatedAt)}</span></div>
    <div class="progress-label"><span>${finished ? "Completed" : answered ? "In progress" : "Not started"}</span><span>${percent}%</span></div><div class="progress-track"><span style="width:${percent}%"></span></div>
    <div class="card-bottom">${score}<button class="text-button" data-action="${finished ? "play-again" : "resume"}" data-id="${quiz.id}">${finished ? "Practice again" : answered ? "Continue" : "Start quiz"} ${icon("arrow", 15)}</button></div>
  </article>`;
}

function emptyLibrary() {
  return `<div class="empty-state"><div class="empty-illustration"><div class="empty-book">${icon("book", 29)}</div><span class="empty-star star-a">${icon("spark", 17)}</span><span class="empty-star star-b">${icon("check", 14)}</span></div><h3>Your next study session starts here.</h3><p>Create your first quiz from a photo or a few lines of text.</p><button class="button button-primary" data-action="new-quiz">${icon("plus", 17)} Make my first quiz</button></div>`;
}

function createView() {
  return `<main class="shell narrow-shell">
    <header class="topbar"><button class="back-link" data-action="home">${icon("back", 18)} Library</button><a class="brand" href="#" data-action="home"><span class="brand-mark">r</span> recall</a><span class="privacy-chip">${icon("lock", 14)} Private</span></header>
    <div class="step-indicator"><span class="step-active"></span><span></span><span></span></div>
    <section class="create-intro"><span class="eyebrow">NEW STUDY SET</span><h1>Make it yours.</h1><p>Add a subject and bring your answer key. We'll turn it into a practice set you can review before you begin.</p></section>
    <div class="form-card">
      <label class="field-label" for="subject-input">What are you studying?</label><input id="subject-input" class="text-input" maxlength="60" placeholder="e.g. Biology · Cell structure" value="${escapeHtml(state.draft.subject)}" />
      <div class="input-divider"><span>ADD YOUR ANSWER KEY</span></div>
      <div class="source-tabs"><button class="source-tab active" data-action="source-text">${icon("file", 16)} Paste text</button><button class="source-tab" data-action="source-image">${icon("image", 16)} Upload a photo</button></div>
      <div class="source-panel" id="text-panel"><div class="entry-modes" role="group" aria-label="Answer key format"><button class="entry-mode ${state.draft.inputMode === "question" ? "active" : ""}" data-action="format-question">Question + answer</button><button class="entry-mode ${state.draft.inputMode === "number" ? "active" : ""}" data-action="format-number">Number + answer only</button></div><label class="field-label" for="answer-text">${state.draft.inputMode === "number" ? "Question numbers and correct answers" : "Questions and correct answers"}</label><textarea id="answer-text" class="answer-textarea" placeholder="${state.draft.inputMode === "number" ? "Enter one number and answer per line:\\n\\n1 | Mitochondria\\n2 | Photosynthesis\\n3 | 42" : "Paste your key here. For example:\\n\\nQ: What is the powerhouse of the cell?\\nA: Mitochondria\\n\\nQ: What process do plants use to make food? | Photosynthesis\\n\\nTip: use Q: / A: lines or put each question and answer on one line separated by |"}">${escapeHtml(state.draft.text)}</textarea><div class="textarea-hint"><span>${state.draft.inputMode === "number" ? "The quiz will ask for the correct answer to each question number." : "Works best with one question and answer per line, or Q: / A: pairs."}</span><span class="char-count">${state.draft.text.length} chars</span></div></div>
      <div class="source-panel image-panel hidden" id="image-panel"><input class="visually-hidden" type="file" id="image-input" accept="image/*" /><button class="upload-zone" id="upload-zone" data-action="choose-image"><span class="upload-icon">${icon("upload", 21)}</span><strong>Choose a photo or scan</strong><span>JPG, PNG or WebP · processed in your browser</span><span class="file-picked" id="file-picked">${escapeHtml(state.draft.filename)}</span></button><div class="privacy-note">${icon("lock", 15)} <span>The image stays on this device and is not saved. OCR runs locally in your browser; the OCR engine is downloaded when needed.</span></div><div class="ocr-status" id="ocr-status" aria-live="polite"></div></div>
      <div class="demo-note">${icon("spark", 16)} <span><strong>Local demo mode.</strong> No AI service is connected. Questions are parsed in your browser; distractors are generated from your answer key. Review them before playing.</span></div>
      <button class="button button-primary full-button" data-action="generate">${icon("spark", 17)} Build my quiz ${icon("arrow", 17)}</button>
    </div>
    <p class="privacy-caption">${icon("lock", 14)} Your answer key stays on your device. No account, no uploads, no sync.</p>
  </main>`;
}

function reviewView() {
  const qs = state.draft.questions;
  return `<main class="shell narrow-shell">
    <header class="topbar"><button class="back-link" data-action="back-create">${icon("back", 18)} Edit source</button><a class="brand" href="#" data-action="home"><span class="brand-mark">r</span> recall</a><span class="privacy-chip">${icon("lock", 14)} Private</span></header>
    <div class="step-indicator"><span class="step-done"></span><span class="step-active"></span><span></span></div>
    <section class="create-intro review-intro"><span class="eyebrow">REVIEW YOUR STUDY SET</span><h1>${escapeHtml(state.draft.subject || "Your quiz")}</h1><p>${qs.length} questions prepared. Check the answers and choices, then save your quiz to your library.</p></section>
    <div class="review-list">${qs.map((q, i) => reviewQuestion(q, i)).join("")}</div>
    <div class="review-actions"><button class="button button-secondary" data-action="back-create">${icon("back", 16)} Edit source</button><button class="button button-primary" data-action="save-quiz">Save to library ${icon("arrow", 17)}</button></div>
    <p class="privacy-caption">${icon("spark", 14)} Demo mode: generated choices are suggestions. Please check each one.</p>
  </main>`;
}

function reviewQuestion(q, index) {
  return `<article class="review-card"><div class="review-card-head"><span class="question-number">QUESTION ${String(index + 1).padStart(2, "0")}</span><button class="icon-button remove-question" data-action="remove-question" data-index="${index}" aria-label="Remove question">${icon("close", 17)}</button></div>
    <label class="sr-only" for="q-text-${index}">Question ${index + 1}</label><textarea class="review-question-input" id="q-text-${index}" data-field="question" data-index="${index}">${escapeHtml(q.question)}</textarea>
    <div class="options-list">${q.options.map((option, oi) => `<label class="option-edit ${oi === q.correctIndex ? "correct-edit" : ""}"><span class="option-letter">${String.fromCharCode(65 + oi)}</span><input data-field="option" data-index="${index}" data-option="${oi}" value="${escapeHtml(option)}" /><span class="option-marker">${oi === q.correctIndex ? icon("check", 15) : ""}</span></label>`).join("")}</div>
    <div class="correct-hint">${icon("check", 14)} Answer key: option ${String.fromCharCode(65 + q.correctIndex)} <span>·</span> <label><input type="checkbox" data-field="topic-enabled" data-index="${index}" ${q.topic ? "checked" : ""}/> Topic</label><input class="topic-input" data-field="topic" data-index="${index}" value="${escapeHtml(q.topic || "")}" placeholder="Add a topic" /></div>
  </article>`;
}

function playView() {
  const quiz = findQuiz(state.activeQuizId);
  if (!quiz) return libraryView();
  const index = quiz.currentIndex;
  const q = quiz.questions[index];
  if (!q) return resultView();
  const selected = quiz.answers[index];
  const answered = selected !== null && selected !== undefined;
  const percent = Math.round(((index + (answered ? 1 : 0)) / quiz.questions.length) * 100);
  const options = q.options.map((option, oi) => {
    let cls = "";
    if (answered && oi === q.correctIndex) cls = "option-correct";
    else if (answered && oi === selected) cls = "option-wrong";
    return `<button class="play-option ${cls}" data-action="answer" data-option="${oi}" ${answered ? "disabled" : ""}><span class="option-letter">${String.fromCharCode(65 + oi)}</span><span>${escapeHtml(option)}</span>${answered && oi === q.correctIndex ? `<span class="answer-state">${icon("check", 17)}</span>` : answered && oi === selected ? `<span class="answer-state">${icon("close", 17)}</span>` : ""}</button>`;
  }).join("");
  return `<main class="shell play-shell">
    <header class="topbar"><button class="back-link" data-action="library-from-play">${icon("back", 18)} Save & exit</button><div class="play-subject">${icon("book", 16)} ${escapeHtml(quiz.subject)}</div><span class="privacy-chip">${icon("lock", 14)} Saved</span></header>
    <div class="quiz-progress"><div class="quiz-progress-label"><span>QUESTION ${String(index + 1).padStart(2, "0")} <span class="of-label">/ ${String(quiz.questions.length).padStart(2, "0")}</span></span><span>${percent}%</span></div><div class="progress-track"><span style="width:${percent}%"></span></div></div>
    <section class="question-stage"><div class="question-kicker">${q.topic ? `<span class="topic-tag">${escapeHtml(q.topic)}</span>` : "TAKE YOUR TIME"}<span class="question-index">${index + 1} of ${quiz.questions.length}</span></div><h1>${escapeHtml(q.question)}</h1><p class="choose-hint">${answered ? "Here's how you did." : "Choose the best answer."}</p><div class="play-options">${options}</div>
      ${answered ? `<div class="feedback ${selected === q.correctIndex ? "feedback-correct" : "feedback-wrong"}"><span class="feedback-icon">${icon(selected === q.correctIndex ? "check" : "close", 17)}</span><span><strong>${selected === q.correctIndex ? "That's right!" : "Not quite."}</strong>${selected === q.correctIndex ? " Keep building on it." : ` The correct answer is ${escapeHtml(q.options[q.correctIndex])}.`}</span></div><button class="button button-primary next-button" data-action="next-question">${index === quiz.questions.length - 1 ? "See my results" : "Next question"} ${icon("arrow", 17)}</button>` : ""}
    </section>
    <footer class="quiz-footer"><span>${icon("lock", 14)} Your progress saves as you go</span><span>${quiz.questions.length - index} to go</span></footer>
  </main>`;
}

function resultView() {
  const quiz = findQuiz(state.activeQuizId);
  if (!quiz) return libraryView();
  const correctCount = quiz.questions.reduce((n, q, i) => n + (quiz.answers[i] === q.correctIndex ? 1 : 0), 0);
  const wrongCount = quiz.questions.length - correctCount;
  const scorePercent = Math.round((correctCount / quiz.questions.length) * 100);
  const wrongTopics = {};
  quiz.questions.forEach((q, i) => {
    if (quiz.answers[i] !== q.correctIndex) {
      const topic = q.topic || "General review";
      wrongTopics[topic] = (wrongTopics[topic] || 0) + 1;
    }
  });
  const weakAreas = Object.entries(wrongTopics).sort((a, b) => b[1] - a[1]);
  const summary = scorePercent === 100 ? "A perfect round. You know this material well." : scorePercent >= 75 ? "Strong work. A little review will make it stick." : scorePercent >= 50 ? "Good progress. Focused practice will help." : "A solid start. Review the tricky parts and try again.";
  return `<main class="shell narrow-shell result-shell">
    <header class="topbar"><button class="back-link" data-action="home">${icon("back", 18)} Library</button><a class="brand" href="#" data-action="home"><span class="brand-mark">r</span> recall</a><span class="privacy-chip">${icon("lock", 14)} Private</span></header>
    <section class="result-hero"><div class="result-medal ${scorePercent >= 70 ? "medal-good" : ""}">${scorePercent === 100 ? icon("spark", 27) : `${scorePercent}%`}</div><span class="eyebrow">ROUND COMPLETE</span><h1>Nice work showing up.</h1><p>${escapeHtml(quiz.subject)} · ${quiz.questions.length} questions</p><div class="score-card"><div class="score-main"><strong>${correctCount}<span>/${quiz.questions.length}</span></strong><span>correct answers</span></div><div class="score-divider"></div><div class="score-stat"><span class="stat-dot stat-green"></span><strong>${correctCount}</strong><span>Correct</span></div><div class="score-stat"><span class="stat-dot stat-red"></span><strong>${wrongCount}</strong><span>To review</span></div></div><p class="result-summary">${summary}</p></section>
    <section class="insights-section"><div class="section-heading insight-heading"><div><span class="eyebrow">YOUR TAKEAWAYS</span><h2>What to review next</h2></div></div>
      ${weakAreas.length ? `<div class="weak-area-list">${weakAreas.map(([topic, count]) => `<div class="weak-area"><span class="weak-icon">${icon("book", 17)}</span><span><strong>${escapeHtml(topic)}</strong><small>${count} question${count === 1 ? "" : "s"} to revisit</small></span><span class="weak-count">${count}</span></div>`).join("")}</div>` : `<div class="all-correct-note">${icon("check", 18)} You got everything right. Keep it fresh with another round.</div>`}
    </section>
    <section class="answer-review"><div class="section-heading"><div><span class="eyebrow">QUESTION BY QUESTION</span><h2>Your answers</h2></div></div>${quiz.questions.map((q, i) => {
      const isCorrect = quiz.answers[i] === q.correctIndex;
      return `<article class="answer-review-card"><span class="review-result-icon ${isCorrect ? "result-ok" : "result-no"}">${icon(isCorrect ? "check" : "close", 15)}</span><div class="answer-review-copy"><span class="review-small-label">QUESTION ${String(i + 1).padStart(2, "0")}${q.topic ? ` · ${escapeHtml(q.topic)}` : ""}</span><strong>${escapeHtml(q.question)}</strong><span class="${isCorrect ? "answer-correct-text" : "answer-wrong-text"}">Your answer: ${escapeHtml(q.options[quiz.answers[i]])}</span>${!isCorrect ? `<span class="answer-correct-text">Correct: ${escapeHtml(q.options[q.correctIndex])}</span>` : ""}</div></article>`;
    }).join("")}</section>
    <div class="result-actions"><button class="button button-secondary" data-action="home">Back to library</button><button class="button button-primary" data-action="replay">${icon("refresh", 17)} Practice again</button></div>
  </main>`;
}

function parseAnswerKey(raw, inputMode = "question") {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const pairs = [];
  if (inputMode === "number") {
    for (const line of lines) {
      const match = line.match(/^(?:question\s*)?(\d+)\s*(?:\||\t|:|[-–—])\s*(?:a(?:nswer)?\s*:\s*)?(.+)$/i);
      if (match) pairs.push({ number: match[1], answer: match[2].trim() });
    }
    return pairs;
  }
  let pendingQuestion = "";
  const addPair = (question, answer) => {
    question = question.replace(/^\s*(?:q(?:uestion)?\s*[:.)-]|\d+[\s.)-])\s*/i, "").trim();
    answer = answer.replace(/^\s*(?:a(?:nswer)?\s*[:.)-])\s*/i, "").trim();
    if (question && answer) pairs.push({ question, answer });
  };
  for (const line of lines) {
    const qAndA = line.match(/^(?:q(?:uestion)?\s*[:.)-]\s*)?(.+?)\s*(?:\||\t|\s+[-–—]\s+)\s*(?:a(?:nswer)?\s*[:.)-]\s*)?(.+)$/i);
    if (qAndA && !/^(?:a(?:nswer)?\s*[:.)-])/i.test(line)) {
      addPair(qAndA[1], qAndA[2]);
      pendingQuestion = "";
      continue;
    }
    const questionMatch = line.match(/^(?:q(?:uestion)?\s*[:.)-]\s*)(.+)$/i);
    if (questionMatch) {
      pendingQuestion = questionMatch[1].trim();
      continue;
    }
    const answerMatch = line.match(/^(?:a(?:nswer)?\s*[:.)-]\s*)(.+)$/i);
    if (answerMatch && pendingQuestion) {
      addPair(pendingQuestion, answerMatch[1]);
      pendingQuestion = "";
      continue;
    }
    if (pendingQuestion) {
      addPair(pendingQuestion, line);
      pendingQuestion = "";
    }
  }
  return pairs;
}

function plausibleExtra(answer, index) {
  const trimmed = answer.trim();
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const value = Number(trimmed);
    const offsets = [value * 0.1 || 1, value * -0.1 || -1, value * 0.5 || 2, value + 1, value - 1];
    return offsets.map((n) => String(Number((value + n).toPrecision(5))));
  }
  const lower = trimmed.toLowerCase();
  if (["yes", "no", "true", "false"].includes(lower)) return ["True", "False", "Neither", "Both"];
  const variants = [
    `None of these: ${trimmed}`,
    `The opposite of ${trimmed}`,
    `A different explanation than ${trimmed}`,
  ];
  return variants.map((value, i) => i === index ? value : value);
}

function createQuestions(pairs) {
  const allAnswers = pairs.map((pair) => pair.answer);
  return pairs.map((pair, index) => {
    const question = pair.number ? `What is the correct answer to question ${pair.number}?` : pair.question;
    const candidates = [
      ...allAnswers.filter((answer, answerIndex) => answerIndex !== index),
      ...plausibleExtra(pair.answer, index),
    ];
    const distinct = [];
    for (const candidate of candidates) {
      if (candidate.trim().toLowerCase() !== pair.answer.trim().toLowerCase()
        && !distinct.some((item) => item.toLowerCase() === candidate.trim().toLowerCase())) {
        distinct.push(candidate.trim());
      }
      if (distinct.length === 3) break;
    }
    const options = [pair.answer, ...distinct];
    while (options.length < 4) options.push(`Not ${pair.answer} (${options.length})`);
    const seed = (index * 7 + question.length * 3) % 4;
    const shuffled = options.map((option, i) => ({ option, original: i })).sort((a, b) => {
      const hashA = (a.original + seed) % 4;
      const hashB = (b.original + seed) % 4;
      return hashA - hashB;
    });
    const correctIndex = shuffled.findIndex((entry) => entry.original === 0);
    return {
      question,
      options: shuffled.map((entry) => entry.option),
      correctIndex,
      topic: "",
    };
  });
}

function findQuiz(id) {
  return state.quizzes.find((quiz) => quiz.id === id);
}

function bindEvents() {
  root.querySelectorAll("[data-action]").forEach((element) => {
    element.addEventListener("click", (event) => {
      const action = element.dataset.action;
      if (action === "home") {
        event.preventDefault();
        state.screen = "library";
        render();
      } else if (action === "new-quiz") openCreate();
      else if (action === "source-text") switchSource("text");
      else if (action === "source-image") switchSource("image");
      else if (action === "format-question" || action === "format-number") switchFormat(action === "format-number" ? "number" : "question");
      else if (action === "choose-image") document.querySelector("#image-input")?.click();
      else if (action === "generate") generateQuiz();
      else if (action === "back-create") { syncDraft(); state.screen = "create"; render(); }
      else if (action === "save-quiz") saveQuiz();
      else if (action === "remove-question") removeQuestion(Number(element.dataset.index));
      else if (action === "delete-quiz") deleteQuiz(element.dataset.id);
      else if (action === "resume" || action === "play-again") startQuiz(element.dataset.id, action === "play-again");
      else if (action === "answer") answerQuestion(Number(element.dataset.option));
      else if (action === "next-question") nextQuestion();
      else if (action === "library-from-play") { state.screen = "library"; render(); }
      else if (action === "replay") startQuiz(state.activeQuizId, true);
    });
  });
  const subject = root.querySelector("#subject-input");
  subject?.addEventListener("input", () => { state.draft.subject = subject.value; });
  const text = root.querySelector("#answer-text");
  text?.addEventListener("input", () => {
    state.draft.text = text.value;
    const count = root.querySelector(".char-count");
    if (count) count.textContent = `${text.value.length} chars`;
  });
  root.querySelector("#image-input")?.addEventListener("change", handleImage);
  root.querySelectorAll(".review-question-input, .option-edit input:not([type=checkbox]), .topic-input").forEach((input) => {
    input.addEventListener("input", () => {
      const q = state.draft.questions[Number(input.dataset.index)];
      if (input.dataset.field === "question") q.question = input.value;
      if (input.dataset.field === "option") q.options[Number(input.dataset.option)] = input.value;
      if (input.dataset.field === "topic") q.topic = input.value;
    });
  });
  root.querySelectorAll('input[data-field="topic-enabled"]').forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (!checkbox.checked) state.draft.questions[Number(checkbox.dataset.index)].topic = "";
      else if (!state.draft.questions[Number(checkbox.dataset.index)].topic) state.draft.questions[Number(checkbox.dataset.index)].topic = "General";
      render();
    });
  });
}

function openCreate() {
  state.draft = { subject: "", text: "", questions: [], filename: "", inputMode: "question" };
  state.screen = "create";
  render();
}

function syncDraft() {
  const subject = root.querySelector("#subject-input");
  const text = root.querySelector("#answer-text");
  if (subject) state.draft.subject = subject.value;
  if (text) state.draft.text = text.value;
}

function switchSource(source) {
  syncDraft();
  const textPanel = root.querySelector("#text-panel");
  const imagePanel = root.querySelector("#image-panel");
  textPanel.classList.toggle("hidden", source !== "text");
  imagePanel.classList.toggle("hidden", source !== "image");
  root.querySelector('[data-action="source-text"]').classList.toggle("active", source === "text");
  root.querySelector('[data-action="source-image"]').classList.toggle("active", source === "image");
}

async function handleImage(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Please choose an image file.");
    return;
  }
  state.draft.filename = file.name;
  const picked = root.querySelector("#file-picked");
  const status = root.querySelector("#ocr-status");
  if (picked) picked.textContent = file.name;
  if (status) status.innerHTML = `<span class="spinner"></span> Loading the local OCR engine…`;
  try {
    const tesseract = await loadTesseract();
    if (status) status.innerHTML = `<span class="spinner"></span> Reading text in your browser…`;
    const result = await tesseract.recognize(file, "eng", { logger: () => {} });
    const extractedText = result.data.text.trim();
    switchSource("text");
    state.draft.text = extractedText;
    if (status) status.textContent = state.draft.text ? "Text extracted. Check it below, then build your quiz." : "No text found. Try a clearer image or paste the text instead.";
    render();
    const textarea = root.querySelector("#answer-text");
    if (textarea) textarea.value = state.draft.text;
    showToast(state.draft.text ? "Text extracted from your image." : "No readable text found.");
  } catch (error) {
    console.error("Local OCR failed:", error);
    if (status) status.textContent = "OCR couldn't start. Check your connection to download the engine, or paste your text instead.";
  }
}

let tesseractPromise;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (tesseractPromise) return tesseractPromise;
  tesseractPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error("OCR library unavailable"));
    script.onerror = () => reject(new Error("OCR library download failed"));
    document.head.appendChild(script);
  });
  return tesseractPromise;
}

function generateQuiz() {
  syncDraft();
  if (!state.draft.subject.trim()) {
    showToast("Add a subject name first.");
    root.querySelector("#subject-input")?.focus();
    return;
  }
  const pairs = parseAnswerKey(state.draft.text, state.draft.inputMode);
  if (!pairs.length) {
    showToast("No question-and-answer pairs found. Check the example format.");
    return;
  }
  state.draft.questions = createQuestions(pairs);
  state.screen = "review";
  render();
}

function removeQuestion(index) {
  state.draft.questions.splice(index, 1);
  if (!state.draft.questions.length) {
    state.screen = "create";
    showToast("Add at least one question to continue.");
  } else render();
}

function saveQuiz() {
  const questions = state.draft.questions;
  if (!questions.length || questions.some((q) => !q.question.trim() || q.options.some((option) => !option.trim()))) {
    showToast("Fill in the question and all four answer choices.");
    return;
  }
  const now = Date.now();
  const quiz = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${now}-${Math.random().toString(36).slice(2)}`,
    subject: state.draft.subject.trim(),
    questions: questions.map((q) => ({ ...q, options: [...q.options] })),
    answers: questions.map(() => null),
    currentIndex: 0,
    bestScore: null,
    createdAt: now,
    updatedAt: now,
  };
  state.quizzes.push(quiz);
  if (persist()) {
    state.activeQuizId = quiz.id;
    state.screen = "library";
    render();
    showToast("Quiz saved to your library.");
  } else state.quizzes.pop();
}

function deleteQuiz(id) {
  const quiz = findQuiz(id);
  if (!quiz || !window.confirm(`Delete "${quiz.subject}" and all its saved progress? This can't be undone.`)) return;
  state.quizzes = state.quizzes.filter((item) => item.id !== id);
  persist();
  render();
}

function startQuiz(id, replay) {
  const quiz = findQuiz(id);
  if (!quiz) return;
  if (replay) {
    quiz.answers = quiz.questions.map(() => null);
    quiz.currentIndex = 0;
  } else if (quiz.currentIndex >= quiz.questions.length) {
    quiz.currentIndex = quiz.answers.findIndex((answer) => answer === null);
    if (quiz.currentIndex < 0) quiz.currentIndex = quiz.questions.length - 1;
  }
  state.activeQuizId = id;
  state.screen = "play";
  quiz.updatedAt = Date.now();
  persist();
  render();
}

function answerQuestion(option) {
  const quiz = findQuiz(state.activeQuizId);
  const index = quiz?.currentIndex;
  if (!quiz || quiz.answers[index] !== null) return;
  quiz.answers[index] = option;
  quiz.updatedAt = Date.now();
  persist();
  render();
}

function nextQuestion() {
  const quiz = findQuiz(state.activeQuizId);
  if (!quiz) return;
  if (quiz.currentIndex < quiz.questions.length - 1) {
    quiz.currentIndex += 1;
    quiz.updatedAt = Date.now();
    persist();
    render();
  } else {
    const score = quiz.questions.reduce((n, q, i) => n + (quiz.answers[i] === q.correctIndex ? 1 : 0), 0);
    quiz.bestScore = quiz.bestScore === null ? score : Math.max(quiz.bestScore, score);
    quiz.updatedAt = Date.now();
    persist();
    state.screen = "results";
    render();
  }
}

render();
