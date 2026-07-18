import essays from './data/essays.json';
import './styles.css';

const draftPrefix = 'essay-practice:draft:';
const themeKey = 'essay-practice:theme';
const savedTheme = localStorage.getItem(themeKey);
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const ratingCriteria = [
  ['content', 'content'],
  ['grammar', 'grammar'],
  ['vocabulary', 'vocabulary'],
  ['linguisticRange', 'linguistic Range'],
  ['structure', 'structure'],
  ['spelling', 'spelling'],
  ['form', 'form']
];
let activeEssay = null;
let answerVisible = false;

document.documentElement.dataset.theme = savedTheme || (prefersDark ? 'dark' : 'light');

const app = document.querySelector('#app');

app.innerHTML = `
  <header class="topbar">
    <div>
      <p class="eyebrow">Essay Writing</p>
      <h1>Practice Questions</h1>
    </div>
    <button class="theme-toggle" type="button" id="themeToggle" aria-label="Toggle dark mode">
      <span class="theme-symbol" aria-hidden="true"></span>
      <span id="themeText"></span>
    </button>
  </header>

  <main class="layout">
    <section class="question-shell" aria-labelledby="questionListTitle">
      <div class="list-header">
        <div>
          <h2 id="questionListTitle">Essay Questions</h2>
          <p>${essays.length} prompts</p>
        </div>
        <label class="search-box">
          <span>Search</span>
          <input id="searchInput" type="search" placeholder="Search questions" autocomplete="off" />
        </label>
      </div>
      <div class="question-grid" id="questionGrid"></div>
      <p class="empty-state" id="emptyState" hidden>No matching questions.</p>
    </section>
  </main>

  <dialog class="essay-dialog" id="essayDialog" aria-labelledby="dialogTitle">
    <form method="dialog">
      <button class="icon-button close-button" value="close" aria-label="Close dialog" type="submit">x</button>
    </form>
    <div class="dialog-content">
      <div class="prompt-block">
        <p class="eyebrow" id="dialogMeta"></p>
        <h2 id="dialogTitle"></h2>
      </div>

      <label class="response-block">
        <span>Your Response</span>
        <textarea id="responseText" rows="10" placeholder="Write your essay response here"></textarea>
      </label>

      <div class="dialog-actions">
        <button class="primary-button" type="button" id="modelAnswerButton">Show Model Answer</button>
        <button class="secondary-button" type="button" id="rateEssayButton">Rate Essay</button>
      </div>

      <section class="answer-panel" id="answerPanel" aria-live="polite" hidden></section>
      <p class="status-message" id="ratingStatus" aria-live="polite" hidden></p>
      <section class="rating-panel" id="ratingPanel" aria-live="polite" hidden></section>
    </div>
  </dialog>
`;

const themeToggle = document.querySelector('#themeToggle');
const themeText = document.querySelector('#themeText');
const questionGrid = document.querySelector('#questionGrid');
const searchInput = document.querySelector('#searchInput');
const emptyState = document.querySelector('#emptyState');
const dialog = document.querySelector('#essayDialog');
const dialogMeta = document.querySelector('#dialogMeta');
const dialogTitle = document.querySelector('#dialogTitle');
const responseText = document.querySelector('#responseText');
const modelAnswerButton = document.querySelector('#modelAnswerButton');
const rateEssayButton = document.querySelector('#rateEssayButton');
const answerPanel = document.querySelector('#answerPanel');
const ratingStatus = document.querySelector('#ratingStatus');
const ratingPanel = document.querySelector('#ratingPanel');

renderThemeText();
renderQuestions(essays);

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem(themeKey, nextTheme);
  renderThemeText();
});

searchInput.addEventListener('input', (event) => {
  const query = event.target.value.trim().toLowerCase();
  const filteredEssays = essays.filter((essay) =>
    `${essay.title} ${essay.prompt}`.toLowerCase().includes(query)
  );
  renderQuestions(filteredEssays);
});

questionGrid.addEventListener('click', (event) => {
  const button = event.target.closest('[data-essay-id]');

  if (!button) {
    return;
  }

  const essay = essays.find((item) => item.id === button.dataset.essayId);

  if (essay) {
    openEssayDialog(essay);
  }
});

responseText.addEventListener('input', () => {
  if (!activeEssay) {
    return;
  }

  localStorage.setItem(`${draftPrefix}${activeEssay.id}`, responseText.value);
  clearRating();
});

modelAnswerButton.addEventListener('click', () => {
  answerVisible = !answerVisible;
  answerPanel.hidden = !answerVisible;
  modelAnswerButton.textContent = answerVisible ? 'Hide Model Answer' : 'Show Model Answer';
});

rateEssayButton.addEventListener('click', async () => {
  if (!activeEssay) {
    return;
  }

  const userEssay = responseText.value.trim();

  if (userEssay.split(/\s+/).filter(Boolean).length < 20) {
    setRatingStatus('Write at least 20 words before requesting an AI rating.', 'error');
    return;
  }

  rateEssayButton.disabled = true;
  rateEssayButton.textContent = 'Rating...';
  ratingPanel.hidden = true;
  setRatingStatus('AI rating in progress. This may take a few seconds.', 'pending');

  try {
    const response = await fetch('/api/rate-essay', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        prompt: activeEssay.prompt,
        modelAnswer: activeEssay.answer,
        userEssay
      })
    });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || 'AI rating failed.');
    }

    ratingPanel.innerHTML = renderRating(payload);
    ratingPanel.hidden = false;
    setRatingStatus('Rating complete.', 'success');
  } catch (error) {
    setRatingStatus(error.message || 'AI rating failed.', 'error');
  } finally {
    rateEssayButton.disabled = false;
    rateEssayButton.textContent = 'Rate Essay';
  }
});

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    dialog.close();
  }
});

dialog.addEventListener('close', () => {
  activeEssay = null;
});

function renderQuestions(items) {
  questionGrid.innerHTML = items
    .map(
      (essay) => `
        <button class="question-card" type="button" data-essay-id="${essay.id}">
          <span class="question-number">${String(essay.number).padStart(2, '0')}</span>
          <span class="question-title">${escapeHtml(essay.title)}</span>
        </button>
      `
    )
    .join('');

  emptyState.hidden = items.length > 0;
}

function openEssayDialog(essay) {
  activeEssay = essay;
  answerVisible = false;
  dialogMeta.textContent = `Question ${String(essay.number).padStart(2, '0')}`;
  dialogTitle.textContent = essay.prompt;
  responseText.value = localStorage.getItem(`${draftPrefix}${essay.id}`) || '';
  answerPanel.innerHTML = renderAnswer(essay.answer);
  answerPanel.hidden = true;
  modelAnswerButton.textContent = 'Show Model Answer';
  clearRating();
  dialog.showModal();
  responseText.focus();
}

function renderAnswer(answer) {
  const bodyParagraphs = answer.body
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join('');

  return `
    <h3>Model Answer</h3>
    <div class="answer-section">
      <h4>Introduction</h4>
      <p>${escapeHtml(answer.introduction)}</p>
    </div>
    <div class="answer-section">
      <h4>Body</h4>
      ${bodyParagraphs}
    </div>
    <div class="answer-section">
      <h4>Conclusion</h4>
      <p>${escapeHtml(answer.conclusion)}</p>
    </div>
  `;
}

function renderRating(rating) {
  const criteriaCards = ratingCriteria
    .map(([key, label]) => renderCriterion(label, rating.criteria[key]))
    .join('');
  const nextSteps = Array.isArray(rating.nextSteps) && rating.nextSteps.length
    ? `<ul>${rating.nextSteps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ul>`
    : '';

  return `
    <h3>Performance Analysis</h3>
    <div class="rating-grid">
      ${criteriaCards}
    </div>
    <div class="total-card">
      <h4>Total Marks</h4>
      <p><span>Score:</span> <strong>${rating.total.score} / ${rating.total.maximum}</strong></p>
    </div>
    <div class="overall-feedback">
      <h4>Overall Feedback</h4>
      <p>${escapeHtml(rating.overallFeedback)}</p>
      ${nextSteps ? `<h4>Next Steps</h4>${nextSteps}` : ''}
    </div>
  `;
}

function renderCriterion(label, criterion) {
  const safeCriterion = criterion || {
    score: 0,
    maximum: 0,
    comments: 'No comment provided.'
  };

  return `
    <details class="criterion-card">
      <summary>
        <span class="criterion-name">${escapeHtml(label)}</span>
        <span class="score-line"><span>Score:</span> <strong>${safeCriterion.score}</strong> <span>/ ${safeCriterion.maximum}</span></span>
        <span class="comment-toggle">View comments</span>
      </summary>
      <p>${escapeHtml(safeCriterion.comments)}</p>
    </details>
  `;
}

function setRatingStatus(message, type) {
  ratingStatus.textContent = message;
  ratingStatus.dataset.type = type;
  ratingStatus.hidden = false;
}

function clearRating() {
  ratingPanel.hidden = true;
  ratingPanel.innerHTML = '';
  ratingStatus.hidden = true;
  ratingStatus.textContent = '';
  delete ratingStatus.dataset.type;
}

function renderThemeText() {
  themeText.textContent = document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark';
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
