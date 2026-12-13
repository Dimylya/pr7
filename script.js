const API_URL = 'https://www.themealdb.com/api/json/v1/1/search.php?s=';
const MAX_CARDS = 6;
const MAX_HISTORY = 5;
const STORAGE_KEY = 'meal-search-history';

const form = document.getElementById('search-form');
const input = document.getElementById('search-input');
const submitBtn = document.getElementById('search-btn');
const statusEl = document.getElementById('status');
const errorEl = document.getElementById('error');
const resultsEl = document.getElementById('results');
const historyEl = document.getElementById('history');
const clearHistoryBtn = document.getElementById('clear-history');

let history = loadHistory();

/* ---------- История ---------- */

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item) => typeof item === 'string' && item.trim())
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // localStorage может быть недоступен — история просто не сохранится
  }
}

function addToHistory(query) {
  const normalized = query.toLowerCase();

  history = history.filter((item) => item.toLowerCase() !== normalized);
  history.unshift(query);
  history = history.slice(0, MAX_HISTORY);

  saveHistory();
  renderHistory();
}

function renderHistory() {
  historyEl.replaceChildren();
  clearHistoryBtn.disabled = history.length === 0;

  if (history.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'history-empty';
    empty.textContent = 'История пока пуста';
    historyEl.append(empty);
    return;
  }

  history.forEach((query) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'history-btn';
    button.dataset.query = query;
    button.textContent = query;
    historyEl.append(button);
  });
}

/* ---------- Отрисовка ---------- */

function showError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function hideError() {
  errorEl.textContent = '';
  errorEl.hidden = true;
}

function createImagePlaceholder() {
  const placeholder = document.createElement('div');
  placeholder.className = 'card-placeholder';
  placeholder.textContent = 'Нет изображения';
  return placeholder;
}

function createCard(meal) {
  const card = document.createElement('article');
  card.className = 'card';

  const media = document.createElement('div');
  media.className = 'card-media';

  if (meal.strMealThumb) {
    const img = document.createElement('img');
    img.src = meal.strMealThumb;
    img.alt = meal.strMeal || 'Блюдо';
    img.loading = 'lazy';
    img.addEventListener('error', () => {
      img.replaceWith(createImagePlaceholder());
    });
    media.append(img);
  } else {
    media.append(createImagePlaceholder());
  }

  const body = document.createElement('div');
  body.className = 'card-body';

  const title = document.createElement('h3');
  title.className = 'card-title';
  title.textContent = meal.strMeal || 'Без названия';
  body.append(title);

  const meta = document.createElement('p');
  meta.className = 'card-meta';
  const category = meal.strCategory || 'Категория не указана';
  const area = meal.strArea || 'Регион не указан';
  meta.textContent = `${category} · ${area}`;
  body.append(meta);

  card.append(media, body);
  return card;
}

function renderMeals(meals) {
  resultsEl.replaceChildren();

  meals.forEach((meal) => {
    resultsEl.append(createCard(meal));
  });
}

/* ---------- Запрос к API ---------- */

async function fetchMeals(query) {
  const url = API_URL + encodeURIComponent(query);

  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error('Не удалось связаться с сервером. Проверьте подключение к интернету.');
  }

  if (!response.ok) {
    throw new Error(`Ошибка сервера (${response.status}). Попробуйте позже.`);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Сервер вернул некорректный ответ. Попробуйте позже.');
  }

  // TheMealDB при отсутствии результатов возвращает meals: null
  return Array.isArray(data.meals) ? data.meals : [];
}

async function search(rawQuery) {
  const query = rawQuery.trim();

  if (!query) {
    showError('Введите название блюда, например chicken или pasta.');
    input.focus();
    return;
  }

  hideError();
  statusEl.textContent = 'Загрузка...';
  submitBtn.disabled = true;

  try {
    const meals = await fetchMeals(query);

    if (meals.length === 0) {
      throw new Error(`По запросу «${query}» ничего не найдено. Попробуйте другое название.`);
    }

    renderMeals(meals.slice(0, MAX_CARDS));
    addToHistory(query);
  } catch (error) {
    resultsEl.replaceChildren();
    showError(error.message || 'Что-то пошло не так. Попробуйте ещё раз.');
  } finally {
    statusEl.textContent = '';
    submitBtn.disabled = false;
  }
}

/* ---------- События ---------- */

form.addEventListener('submit', (event) => {
  event.preventDefault();
  search(input.value);
});

// Делегирование кликов по кнопкам истории
historyEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-query]');
  if (!button) return;

  const query = button.dataset.query;
  input.value = query;
  search(query);
});

clearHistoryBtn.addEventListener('click', () => {
  history = [];
  saveHistory();
  renderHistory();
});

renderHistory();
