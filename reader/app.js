'use strict';

const library = window.zeldaChapters;
const copy = {
  'zh-Hans': {
    name: '海拉鲁编年史', intro: '从创世、时间分岔，到海拉鲁最后一战。沿着游戏画面，重走林克与塞尔达的故事。', language: '切换语言',
    start: '从第一章开始', chapters: '章节目录', frame: '分镜', chapter: '第 {n} 章', pages: '翻页', close: '关闭人物简介',
    speech: '朗读本章', stop: '停止朗读', previous: '上一页', next: '下一页',
    credits: '场景与人物图源', markdown: '阅读 Markdown', spoiler: '正文包含主线与结局剧透。', back: '返回目录',
  },
  'zh-Hant': {
    name: '海拉魯編年史', intro: '從創世、時間分岔，到海拉魯最後一戰。沿著遊戲畫面，重走林克與薩爾達的故事。', language: '切換語言',
    start: '從第一章開始', chapters: '章節目錄', frame: '分鏡', chapter: '第 {n} 章', pages: '翻頁', close: '關閉人物簡介',
    speech: '朗讀本章', stop: '停止朗讀', previous: '上一頁', next: '下一頁',
    credits: '場景與人物圖源', markdown: '閱讀 Markdown', spoiler: '正文包含主線與結局劇透。', back: '返回目錄',
  },
  en: {
    name: 'The Hyrule Chronicle', intro: 'From the birth of Hyrule to its divided timelines and final battles. Follow Link and Zelda through scenes from the games.', language: 'Change language',
    start: 'Start reading', chapters: 'Chapters', frame: 'Panels', chapter: 'Chapter {n}', pages: 'Turn pages', close: 'Close character profile',
    speech: 'Read chapter aloud', stop: 'Stop reading', previous: 'Previous page', next: 'Next page',
    credits: 'Image credits', markdown: 'Read the Markdown', spoiler: 'Contains story and ending spoilers.', back: 'Back to chapters',
  },
};
const covers = [
  'assets/scenes/skyloft-fall.webp',
  'assets/scenes/lorule-palace.webp',
  'assets/scenes/termina-moon.jpg',
  'assets/scenes/great-sea-rescue.jpg',
  'assets/scenes/totk-dragons.webp',
];
const hero = 'assets/scenes/totk-modern-link.jpg';
const repo = 'https://github.com/Owen-Leehx/zelda-story-chronicle/blob/main/';
const localeFolders = { 'zh-Hans': '', 'zh-Hant': 'zh-Hant/', en: 'en/' };
const app = document.querySelector('#app');
const footer = document.querySelector('#footer');
const languages = document.querySelector('#languages');
const dialog = document.querySelector('#character-dialog');
const synth = window.speechSynthesis;
let narrationRun = 0;
let currentView;

function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children.filter((child) => child != null));
  return node;
}

function anchor(label, href, className, attributes = {}) {
  return element('a', { href, ...(className && { class: className }), ...attributes }, label);
}

function frameNumber(i) {
  return String(i).padStart(2, '0');
}

function url({ lang, chapter, panel }) {
  const hash = new URLSearchParams({ lang });
  if (chapter) hash.set('chapter', chapter);
  if (panel > 1) hash.set('panel', panel);
  return '#' + hash;
}

function state() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const lang = Object.hasOwn(copy, hash.get('lang')) ? hash.get('lang') : 'zh-Hans';
  const chapters = library[lang];
  const index = chapters.findIndex((entry) => entry.id === hash.get('chapter'));
  const chapter = chapters[index];
  const requested = Number(hash.get('panel'));
  const panel = chapter
    ? Math.min(Number.isInteger(requested) && requested > 0 ? requested : 1, chapter.panels.length)
    : 0;
  return { lang, chapters, chapter, index, panel, t: copy[lang] };
}

function image(src, alt, eager = false) {
  return element('img', { src, alt, loading: eager ? 'eager' : 'lazy', decoding: 'async' });
}

function sourceLink(path) {
  return path.startsWith('https://') ? path : repo + path;
}

function home({ lang, chapters, t }) {
  const opener = element('section', { class: 'hero' },
    image(hero, '', true),
    element('div', { class: 'hero-content' },
      element('h1', {}, t.name),
      element('p', {}, t.intro),
      anchor(t.start, url({ lang, chapter: chapters[0].id }), 'button primary'),
    ),
  );
  const list = element('section', { class: 'chapters', id: 'chapters' },
    element('div', { class: 'section-heading' }, element('h2', {}, t.chapters), element('p', {}, t.spoiler)),
    element('ol', { class: 'chapter-grid' }, ...chapters.map((chapter, index) => {
      const label = t.chapter.replace('{n}', index + 1);
      return element('li', {}, element('a', { class: 'chapter-card', href: url({ lang, chapter: chapter.id }) },
        image(covers[index], '', true),
        element('div', { class: 'chapter-card-text' },
          element('span', { class: 'chapter-label' }, label),
          element('h3', {}, chapter.title),
          element('span', { class: 'card-count' }, t.frame + ' · ' + chapter.panels.length),
        ),
      ));
    })),
  );
  return [opener, list];
}

function profileButton(card, t, className, ...label) {
  const button = element('button', {
    type: 'button', class: className, 'aria-haspopup': 'dialog', 'aria-controls': dialog.id,
  }, ...label);
  button.addEventListener('click', () => {
    const close = element('button', {
      type: 'button', class: 'profile-close', 'aria-label': t.close, autofocus: '',
    }, '×');
    close.addEventListener('click', () => dialog.close());
    dialog.replaceChildren(element('div', { class: 'profile-content' },
      close,
      image(card.image, card.name, true),
      element('h2', { id: 'character-name' }, card.name),
      element('p', {}, card.text),
    ));
    dialog.showModal();
  });
  return button;
}

function characterMentions(chapter, lang, t) {
  const names = new Map();
  for (const card of chapter.cast) {
    const base = card.name.replace(/\s*[（(].*$/u, '');
    for (const alias of base.split(/\s*[／/、]\s*/u)) {
      const key = alias.toLowerCase();
      if (!key) continue;
      names.set(key, names.has(key) ? null : card);
    }
  }
  const alternatives = [...names]
    .filter(([, card]) => card)
    .map(([name]) => name)
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!alternatives.length) return (text) => [text];

  const expression = alternatives.join('|');
  const pattern = new RegExp(lang === 'en' ? '\\b(?:' + expression + ')\\b' : expression, 'giu');
  return (text) => {
    const parts = [];
    let offset = 0;
    for (const match of text.matchAll(pattern)) {
      const [name] = match;
      parts.push(text.slice(offset, match.index), profileButton(names.get(name.toLowerCase()), t, 'character-link', name));
      offset = match.index + name.length;
    }
    parts.push(text.slice(offset));
    return parts;
  };
}

function pageDestination(view, step) {
  const { lang, chapters, chapter, index, panel } = view;
  const next = panel + step;
  if (next >= 1 && next <= chapter.panels.length) return url({ lang, chapter: chapter.id, panel: next });

  const neighbor = chapters[index + step];
  if (!neighbor) return null;
  return url({ lang, chapter: neighbor.id, panel: step < 0 ? neighbor.panels.length : 1 });
}

function chapterPage(view, turn) {
  const { chapter, panel, lang, t } = view;
  const entry = chapter.panels[panel - 1];
  const mentions = characterMentions(chapter, lang, t);
  const previous = pageDestination(view, -1);
  const next = pageDestination(view, 1);
  const figure = element('figure', { class: 'panel book-leaf' },
    image(entry.image.src, entry.image.alt, true),
    element('figcaption', {},
      element('div', {},
        element('h3', { tabindex: '-1' }, ...mentions(entry.title)),
        ...entry.paragraphs.map((paragraph) => element('p', {}, ...mentions(paragraph))),
        entry.related.length ? element('div', { class: 'related' }, ...entry.related.map(
          (link) => anchor(link.label, url({ lang, chapter: link.chapter })))) : null,
      ),
    ),
  );
  const book = element('div', { class: turn ? 'book-stage turn-' + turn : 'book-stage' }, figure);
  return element('section', { class: 'single-panel', id: 'story-page', 'aria-label': t.frame },
    element('div', { class: 'panel-meta' },
      element('h2', {}, entry.section),
      element('span', { class: 'frame-count' }, frameNumber(panel) + ' / ' + frameNumber(chapter.panels.length)),
    ),
    book,
    element('nav', { class: 'paging', 'aria-label': t.pages },
      previous ? anchor('← ' + t.previous, previous, 'button') : element('button', { class: 'button', disabled: '' }, '← ' + t.previous),
      next ? anchor(t.next + ' →', next, 'button') : element('button', { class: 'button', disabled: '' }, t.next + ' →'),
    ),
  );
}

function characters(chapter, t) {
  return element('details', { class: 'cast', id: 'cast' },
    element('summary', {}, chapter.castTitle),
    element('ul', { class: 'cast-grid' }, ...chapter.cast.map((card) =>
      element('li', {},
        profileButton(card, t, 'cast-card', image(card.image, ''), element('span', {}, card.name)),
      ),
    )),
  );
}

function appendix(entry) {
  return element('details', { class: 'appendix' },
    element('summary', {}, entry.title),
    ...entry.images.map((figure) =>
      element('figure', {}, image(figure.src, figure.alt), element('figcaption', {}, figure.alt))),
    ...entry.text.map((line) =>
      element('p', {}, line.text, ...line.links.map((link) => anchor(link.label, sourceLink(link.url), 'source')))),
  );
}

function stopSpeech() {
  narrationRun += 1;
  synth?.cancel();
}

function speechButton(chapter, lang, t) {
  const button = element('button', { type: 'button', class: 'button listen', 'aria-pressed': 'false' }, t.speech);
  let reading = false;
  function setReading(value) {
    reading = value;
    button.textContent = value ? t.stop : t.speech;
    button.setAttribute('aria-pressed', String(value));
  }
  button.addEventListener('click', () => {
    stopSpeech();
    if (reading) {
      setReading(false);
      return;
    }
    const run = narrationRun;
    const queue = chapter.panels.flatMap(({ title, paragraphs }) => [title, ...paragraphs]).values();
    const voiceLanguage = { 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW', en: 'en' }[lang];
    const voices = synth.getVoices();
    const voice = voices.find((option) => option.lang === voiceLanguage)
      ?? voices.find((option) => option.lang.startsWith(voiceLanguage.split('-')[0]));
    function readNext() {
      if (run !== narrationRun) return;
      const { value, done } = queue.next();
      if (done) {
        setReading(false);
        return;
      }
      const speech = new SpeechSynthesisUtterance(value);
      speech.lang = voiceLanguage;
      if (voice) speech.voice = voice;
      speech.onend = readNext;
      speech.onerror = () => { if (run === narrationRun) setReading(false); };
      synth.speak(speech);
    }
    setReading(true);
    readNext();
  });
  return button;
}

function read(view, turn) {
  const { lang, chapter, index, t } = view;
  const articleHeader = element('header', { class: 'article-header' },
    anchor('← ' + t.back, url({ lang }), 'back'),
    element('p', { class: 'chapter-label' }, t.chapter.replace('{n}', index + 1)),
    element('h1', { tabindex: '-1' }, chapter.title),
    synth && typeof SpeechSynthesisUtterance === 'function' ? speechButton(chapter, lang, t) : null,
  );
  return element('article', { class: 'reader' },
    articleHeader,
    chapterPage(view, turn),
    characters(chapter, t),
    ...chapter.extras.map(appendix),
    chapter.references.length ? element('details', { class: 'appendix' },
      element('summary', {}, chapter.referencesTitle),
      element('ul', {}, ...chapter.references.map((link) =>
        element('li', {}, anchor(link.label, sourceLink(link.url))))),
    ) : null,
  );
}

function pageTurn(previous, view) {
  if (!previous?.chapter || !view.chapter || previous.lang !== view.lang) return null;
  const change = view.index - previous.index || view.panel - previous.panel;
  return change > 0 ? 'next' : change < 0 ? 'previous' : null;
}

function preloadNeighbors({ chapter, panel }) {
  if (!chapter) return;
  for (const index of [panel - 2, panel]) {
    const neighbor = chapter.panels[index];
    if (neighbor) {
      const preload = new Image();
      preload.fetchPriority = 'low';
      preload.src = neighbor.image.src;
    }
  }
}

function render(navigate = false) {
  const view = state();
  const { lang, chapter, t, panel } = view;
  const turn = pageTurn(currentView, view);
  if (dialog.open) dialog.close();

  if (turn && currentView.chapter === chapter) {
    const page = chapterPage(view, turn);
    document.querySelector('#story-page').replaceWith(page);
    page.querySelector('h3').focus({ preventScroll: true });
    if (page.getBoundingClientRect().top < 0) page.scrollIntoView({ block: 'start' });
  } else {
    stopSpeech();
    document.documentElement.lang = lang;
    document.title = chapter ? chapter.title + ' · ' + t.name : t.name;
    const brand = document.querySelector('#brand');
    brand.textContent = t.name;
    brand.href = url({ lang });
    languages.setAttribute('aria-label', t.language);
    app.replaceChildren(...(chapter ? [read(view, turn)] : home(view)));
    const folder = localeFolders[lang];
    footer.replaceChildren(
      anchor(t.markdown, repo + (chapter?.source ?? folder + 'README.md')),
      anchor(t.credits, repo + folder + 'reference/MEDIA.md'),
    );
    if (navigate) {
      window.scrollTo(0, 0);
      app.querySelector('h1')?.focus({ preventScroll: true });
    }
  }

  for (const link of languages.querySelectorAll('a')) {
    link.href = url({ lang: link.lang, chapter: chapter?.id, panel });
    link.setAttribute('aria-current', String(link.lang === lang));
  }
  preloadNeighbors(view);
  currentView = view;
}

dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});
window.addEventListener('hashchange', () => render(true));
window.addEventListener('keydown', (event) => {
  if (dialog.open || !currentView.chapter || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  const destination = pageDestination(currentView, event.key === 'ArrowLeft' ? -1 : 1);
  if (!destination) return;
  event.preventDefault();
  location.hash = destination;
});
render();
