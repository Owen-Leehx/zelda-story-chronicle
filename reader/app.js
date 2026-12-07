'use strict';

const library = window.zeldaChapters;
const portraits = Object.fromEntries(Object.entries(library).map(([lang, chapters]) => [
  lang,
  new Map(chapters.flatMap((chapter) => chapter.cast.map((card) => [card.image, card]))),
]));
const copy = {
  'zh-Hans': {
    name: '海拉鲁编年史', intro: '从创世、时间分岔，到海拉鲁最后一战。沿着游戏画面，重走林克与塞尔达的故事。', language: '切换语言',
    start: '从第一章开始', chapters: '章节目录', frame: '分镜', chapter: '第 {n} 章', pages: '翻页', profileClose: '关闭人物简介', details: '人物与资料', options: '阅读选项', sceneCast: '本格人物', close: '关闭', caption: '旁白与人物',
    fullscreen: '全屏', exitFullscreen: '退出全屏', fullscreenUnavailable: '此浏览器未开启系统全屏。',
    speech: '朗读本章', stop: '停止朗读', previous: '上一页', next: '下一页',
    credits: '场景与人物图源', markdown: '阅读 Markdown', spoiler: '正文包含主线与结局剧透。', back: '返回目录',
  },
  'zh-Hant': {
    name: '海拉魯編年史', intro: '從創世、時間分岔，到海拉魯最後一戰。沿著遊戲畫面，重走林克與薩爾達的故事。', language: '切換語言',
    start: '從第一章開始', chapters: '章節目錄', frame: '分鏡', chapter: '第 {n} 章', pages: '翻頁', profileClose: '關閉人物簡介', details: '人物與資料', options: '閱讀選項', sceneCast: '本格人物', close: '關閉', caption: '旁白與人物',
    fullscreen: '全螢幕', exitFullscreen: '離開全螢幕', fullscreenUnavailable: '此瀏覽器未開啟系統全螢幕。',
    speech: '朗讀本章', stop: '停止朗讀', previous: '上一頁', next: '下一頁',
    credits: '場景與人物圖源', markdown: '閱讀 Markdown', spoiler: '正文包含主線與結局劇透。', back: '返回目錄',
  },
  en: {
    name: 'The Hyrule Chronicle', intro: 'From the birth of Hyrule to its divided timelines and final battles. Follow Link and Zelda through scenes from the games.', language: 'Change language',
    start: 'Start reading', chapters: 'Chapters', frame: 'Panels', chapter: 'Chapter {n}', pages: 'Turn pages', profileClose: 'Close character profile', details: 'Cast & sources', options: 'Reading options', sceneCast: 'Characters in this scene', close: 'Close', caption: 'Narration & portraits',
    fullscreen: 'Fullscreen', exitFullscreen: 'Exit fullscreen', fullscreenUnavailable: 'System fullscreen is unavailable in this browser.',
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
const chapterDialog = document.querySelector('#chapter-dialog');
const readingDialog = document.querySelector('#reading-dialog');
const synth = window.speechSynthesis;
let narrationRun = 0;
let currentView;
let showNarration = true;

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

function closeButton(modal, label) {
  const button = element('button', {
    type: 'button', class: 'profile-close', 'aria-label': label, autofocus: '',
  }, '×');
  button.addEventListener('click', () => modal.close());
  return button;
}

function profileButton(card, t, className, ...label) {
  const button = element('button', {
    type: 'button', class: className, 'aria-haspopup': 'dialog', 'aria-controls': dialog.id,
  }, ...label);
  button.addEventListener('click', () => {
    dialog.replaceChildren(element('div', { class: 'profile-content' },
      closeButton(dialog, t.profileClose),
      image(card.image, card.name, true),
      element('h2', { id: 'character-name' }, card.name),
      element('p', {}, card.text),
    ));
    dialog.showModal();
  });
  return button;
}

function characterMentions(chapter, entry, lang, t) {
  const participants = new Set(entry.participants);
  const candidates = new Map();
  for (const card of chapter.cast) {
    const base = card.name.replace(/\s*[（(].*$/u, '');
    for (const alias of base.split(/\s*[／/、]\s*/u)) {
      const key = alias.toLowerCase();
      if (!key) continue;
      candidates.set(key, [...(candidates.get(key) ?? []), card]);
    }
  }
  const names = new Map([...candidates].map(([name, cards]) => {
    if (cards.length === 1) return [name, cards[0]];
    const inScene = cards.filter((card) => participants.has(card.image));
    return [name, inScene.length === 1 ? inScene[0] : null];
  }));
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

function supportSwipe(art, view) {
  let swipe;
  art.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    if (!event.isPrimary) {
      swipe = null;
      return;
    }
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    art.setPointerCapture(event.pointerId);
  });
  art.addEventListener('pointercancel', () => { swipe = null; });
  art.addEventListener('lostpointercapture', () => { swipe = null; });
  art.addEventListener('pointerup', (event) => {
    if (swipe?.id !== event.pointerId) return;
    const horizontal = event.clientX - swipe.x;
    const vertical = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(horizontal) < 55 || Math.abs(horizontal) < 1.4 * Math.abs(vertical)) return;

    const destination = pageDestination(view, horizontal < 0 ? 1 : -1);
    if (destination) location.hash = destination;
  });
}

function sceneCast(entry, lang, t) {
  return element('ul', { class: 'scene-cast', 'aria-label': t.sceneCast },
    ...entry.castImages.map((src) => {
      const card = portraits[lang].get(src);
      const button = profileButton(card, t, 'scene-profile',
        element('span', { class: 'scene-portrait' }, image(src, '')),
        element('span', { class: 'scene-profile-text' },
          element('strong', {}, card.name),
          element('span', { class: 'scene-profile-note' }, card.text),
        ),
      );
      button.setAttribute('aria-label', card.name);
      return element('li', {}, button);
    }),
  );
}

function chapterPage(view, turn) {
  const { chapter, panel, lang, t } = view;
  const entry = chapter.panels[panel - 1];
  const mentions = characterMentions(chapter, entry, lang, t);
  const previous = pageDestination(view, -1);
  const next = pageDestination(view, 1);
  const sceneImage = image(entry.image.src, entry.image.alt, true);
  sceneImage.draggable = false;
  const artwork = element('div', { class: 'scene-artwork', tabindex: '-1' }, sceneImage);
  supportSwipe(artwork, view);
  const caption = element('figcaption', { id: 'narration' },
    entry.castImages.length ? sceneCast(entry, lang, t) : null,
    element('div', { class: 'narration' },
      element('p', { class: 'scene-section' }, entry.section),
      element('h2', { id: 'scene-title', tabindex: '-1' }, ...mentions(entry.title)),
      ...entry.paragraphs.map((paragraph) => element('p', {}, ...mentions(paragraph))),
      entry.related.length ? element('div', { class: 'related' }, ...entry.related.map(
        (link) => anchor(link.label, url({ lang, chapter: link.chapter })))) : null,
    ),
  );
  caption.hidden = !showNarration;
  const figure = element('figure', { class: 'panel book-leaf' }, artwork, caption);
  const book = element('div', { class: turn ? 'book-stage turn-' + turn : 'book-stage' }, figure);
  return element('section', { class: 'single-panel', id: 'story-page', 'aria-label': t.frame },
    book,
    element('nav', { class: 'paging', 'aria-label': t.pages },
      previous ? anchor('← ' + t.previous, previous, 'button') : element('button', { class: 'button', disabled: '' }, '← ' + t.previous),
      element('span', { class: 'frame-count' }, frameNumber(panel) + ' / ' + frameNumber(chapter.panels.length)),
      next ? anchor(t.next + ' →', next, 'button') : element('button', { class: 'button', disabled: '' }, t.next + ' →'),
    ),
  );
}

function characters(chapter, t) {
  return element('section', { class: 'cast', id: 'cast', 'aria-labelledby': 'cast-title' },
    element('h3', { id: 'cast-title' }, chapter.castTitle),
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

function sourceLinks({ lang, chapter, t }) {
  const folder = localeFolders[lang];
  return [
    anchor(t.markdown, repo + (chapter?.source ?? folder + 'README.md')),
    anchor(t.credits, repo + folder + 'reference/MEDIA.md'),
  ];
}

function chapterDetails(view) {
  const { chapter, t } = view;
  const button = element('button', {
    type: 'button', class: 'button', 'aria-haspopup': 'dialog', 'aria-controls': chapterDialog.id,
  }, t.details);
  button.addEventListener('click', () => {
    readingDialog.close();
    chapterDialog.replaceChildren(
      element('header', { class: 'chapter-dialog-header' },
        element('h2', { id: 'chapter-dialog-title' }, t.details),
        closeButton(chapterDialog, t.close),
      ),
      element('div', { class: 'chapter-dialog-body' },
        characters(chapter, t),
        ...chapter.extras.map(appendix),
        chapter.references.length ? element('details', { class: 'appendix' },
          element('summary', {}, chapter.referencesTitle),
          element('ul', {}, ...chapter.references.map((link) =>
            element('li', {}, anchor(link.label, sourceLink(link.url))))),
        ) : null,
        element('div', { class: 'chapter-sources' }, ...sourceLinks(view)),
      ),
    );
    chapterDialog.showModal();
  });
  return button;
}

function updateFullscreenButton(button, t) {
  button.textContent = document.fullscreenElement ? t.exitFullscreen : t.fullscreen;
  button.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
}

function fullscreenControl(t) {
  if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) return null;
  const button = element('button', { type: 'button', id: 'fullscreen-toggle', class: 'button' });
  const status = element('span', { class: 'fullscreen-status', role: 'status' });
  updateFullscreenButton(button, t);
  button.addEventListener('click', async () => {
    status.textContent = '';
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      }
      readingDialog.close();
    } catch {
      status.textContent = t.fullscreenUnavailable;
    }
  });
  return element('div', { class: 'fullscreen-control' }, button, status);
}

function narrationControl(t) {
  const button = element('button', {
    type: 'button', class: 'button', 'aria-controls': 'narration', 'aria-pressed': String(showNarration),
  }, t.caption);
  button.addEventListener('click', () => {
    showNarration = !showNarration;
    document.querySelector('#narration').hidden = !showNarration;
    button.setAttribute('aria-pressed', String(showNarration));
    readingDialog.close();
  });
  return button;
}

function readingOptions(view) {
  const { lang, chapter, t } = view;
  const button = element('button', {
    type: 'button', class: 'reading-options', 'aria-haspopup': 'dialog', 'aria-controls': readingDialog.id,
  }, t.options);
  const listen = synth && typeof SpeechSynthesisUtterance === 'function' ? speechButton(chapter, lang, t) : null;
  listen?.addEventListener('click', () => readingDialog.close());
  const actions = element('div', { class: 'reader-tools' },
    chapterDetails(view),
    listen,
    narrationControl(t),
    fullscreenControl(t),
  );
  button.addEventListener('click', () => {
    const translations = [...languages.querySelectorAll('a')].map((link) =>
      anchor(link.textContent, url({ lang: link.lang, chapter: chapter.id, panel: currentView.panel }), null, {
        lang: link.lang, 'aria-current': String(link.lang === lang),
      }));
    readingDialog.replaceChildren(
      element('header', { class: 'chapter-dialog-header' },
        element('h2', { id: 'reading-dialog-title' }, t.options),
        closeButton(readingDialog, t.close),
      ),
      element('div', { class: 'reading-dialog-body' },
        actions,
        element('nav', { class: 'reader-languages', 'aria-label': t.language }, ...translations),
      ),
    );
    readingDialog.showModal();
  });
  return button;
}

function read(view, turn) {
  const { lang, chapter, t } = view;
  return element('article', { class: 'reader' },
    element('header', { class: 'article-header' },
      anchor('← ' + t.back, url({ lang }), 'back'),
      element('h1', { tabindex: '-1' }, chapter.title),
      readingOptions(view),
    ),
    chapterPage(view, turn),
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
  const { lang, chapter, t } = view;
  const turn = pageTurn(currentView, view);
  if (dialog.open) dialog.close();
  if (chapterDialog.open) chapterDialog.close();
  if (readingDialog.open) readingDialog.close();
  document.body.classList.toggle('reading', Boolean(chapter));

  if (turn && currentView.chapter === chapter) {
    const page = chapterPage(view, turn);
    document.querySelector('#story-page').replaceWith(page);
    window.scrollTo(0, 0);
    page.querySelector(showNarration ? '#scene-title' : '.scene-artwork').focus({ preventScroll: true });
  } else {
    stopSpeech();
    document.documentElement.lang = lang;
    document.title = chapter ? chapter.title + ' · ' + t.name : t.name;
    const brand = document.querySelector('#brand');
    brand.textContent = t.name;
    brand.href = url({ lang });
    languages.setAttribute('aria-label', t.language);
    app.replaceChildren(...(chapter ? [read(view, turn)] : home(view)));
    if (!chapter) {
      footer.replaceChildren(...sourceLinks(view));
      if (document.fullscreenElement === document.documentElement) document.exitFullscreen().catch(() => {});
    }
    if (navigate) {
      window.scrollTo(0, 0);
      app.querySelector('h1')?.focus({ preventScroll: true });
    }
  }

  for (const link of languages.querySelectorAll('a')) {
    link.href = url({ lang: link.lang });
    link.setAttribute('aria-current', String(link.lang === lang));
  }
  preloadNeighbors(view);
  currentView = view;
}

for (const modal of [dialog, chapterDialog, readingDialog]) {
  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.close();
  });
}
document.addEventListener('fullscreenchange', () => {
  const button = document.querySelector('#fullscreen-toggle');
  if (button) updateFullscreenButton(button, currentView.t);
});
window.addEventListener('hashchange', () => render(true));
window.addEventListener('keydown', (event) => {
  if (dialog.open || chapterDialog.open || readingDialog.open || !currentView.chapter || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  const destination = pageDestination(currentView, event.key === 'ArrowLeft' ? -1 : 1);
  if (!destination) return;
  event.preventDefault();
  location.hash = destination;
});
render();
