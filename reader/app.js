'use strict';

const library = window.zeldaChapters;
const copy = {
  'zh-Hans': {
    name: '海拉鲁编年史', intro: '从创世、时间分岔，到海拉鲁最后一战。沿着游戏画面，重走林克与塞尔达的故事。', language: '切换语言',
    start: '从第一章开始', chapters: '章节目录', frame: '分镜', chapter: '第 {n} 章', all: '整章连读', single: '逐格翻页',
    speech: '朗读本章', stop: '停止朗读', previous: '上一格', next: '下一格', prevChapter: '上一章', nextChapter: '下一章',
    credits: '场景与人物图源', markdown: '阅读 Markdown', spoiler: '正文包含主线与结局剧透。', back: '返回目录',
  },
  'zh-Hant': {
    name: '海拉魯編年史', intro: '從創世、時間分岔，到海拉魯最後一戰。沿著遊戲畫面，重走林克與薩爾達的故事。', language: '切換語言',
    start: '從第一章開始', chapters: '章節目錄', frame: '分鏡', chapter: '第 {n} 章', all: '整章連讀', single: '逐格翻頁',
    speech: '朗讀本章', stop: '停止朗讀', previous: '上一格', next: '下一格', prevChapter: '上一章', nextChapter: '下一章',
    credits: '場景與人物圖源', markdown: '閱讀 Markdown', spoiler: '正文包含主線與結局劇透。', back: '返回目錄',
  },
  en: {
    name: 'The Hyrule Chronicle', intro: 'From the birth of Hyrule to its divided timelines and final battles. Follow Link and Zelda through scenes from the games.', language: 'Change language',
    start: 'Start reading', chapters: 'Chapters', frame: 'Panels', chapter: 'Chapter {n}', all: 'Full chapter', single: 'Panel by panel',
    speech: 'Read chapter aloud', stop: 'Stop reading', previous: 'Previous panel', next: 'Next panel', prevChapter: 'Previous chapter', nextChapter: 'Next chapter',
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
const synth = window.speechSynthesis;
let narrationRun = 0;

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
  if (panel) hash.set('panel', panel);
  return '#' + hash;
}

function state() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const lang = Object.hasOwn(copy, hash.get('lang')) ? hash.get('lang') : 'zh-Hans';
  const chapters = library[lang];
  const index = chapters.findIndex((entry) => entry.id === hash.get('chapter'));
  const chapter = chapters[index];
  const requested = Number(hash.get('panel'));
  const panel = chapter && Number.isInteger(requested) && requested > 0
    ? Math.min(requested, chapter.panels.length) : 0;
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

function panelFigure(panel, { lang, chapter, t, panel: current }) {
  return element('figure', { class: 'panel' },
    image(panel.image.src, panel.image.alt, Boolean(current) || panel.number <= 2),
    element('figcaption', {},
      anchor(frameNumber(panel.number), url({ lang, chapter: chapter.id, panel: panel.number }), 'panel-number',
        { 'aria-label': t.frame + ' ' + panel.number }),
      element('div', {},
        element('h3', {}, panel.title),
        element('p', {}, panel.text),
        panel.related.length ? element('div', { class: 'related' }, ...panel.related.map(
          (link) => anchor(link.label, url({ lang, chapter: link.chapter })))) : null,
      ),
    ),
  );
}

function chapterPanels(view) {
  const { chapter, panel, lang, t } = view;
  if (panel) {
    const entry = chapter.panels[panel - 1];
    const panelUrl = (n) => url({ lang, chapter: chapter.id, panel: n });
    return element('section', { class: 'single-panel', 'aria-label': t.single },
      element('div', { class: 'panel-meta' },
        element('h2', {}, entry.section),
        element('span', { class: 'frame-count' }, frameNumber(panel) + ' / ' + frameNumber(chapter.panels.length)),
      ),
      panelFigure(entry, view),
      element('nav', { class: 'paging', 'aria-label': t.frame },
        panel > 1 ? anchor('← ' + t.previous, panelUrl(panel - 1), 'button') : element('span'),
        panel < chapter.panels.length ? anchor(t.next + ' →', panelUrl(panel + 1), 'button')
          : anchor(chapter.castTitle + ' ↓', url({ lang, chapter: chapter.id }), 'button', { 'data-jump-to-cast': '' }),
      ),
    );
  }
  const groups = new Map();
  for (const entry of chapter.panels) {
    if (!groups.has(entry.section)) groups.set(entry.section, []);
    groups.get(entry.section).push(entry);
  }
  return element('div', { class: 'panel-sections' }, ...Array.from(groups, ([section, panels]) =>
    element('section', { class: 'scene-group' },
      element('h2', {}, section),
      element('div', { class: 'panels' }, ...panels.map((entry) => panelFigure(entry, view))),
    ),
  ));
}

function characters(chapter) {
  return element('section', { class: 'cast', id: 'cast', tabindex: '-1' },
    element('h2', {}, chapter.castTitle),
    element('ul', { class: 'cast-grid' }, ...chapter.cast.map((card) =>
      element('li', { class: 'cast-card' },
        image(card.image, card.name),
        element('h3', {}, card.name),
        element('p', {}, card.text),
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
    const queue = chapter.panels.values();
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
      const separator = lang === 'en' ? '. ' : '。';
      const speech = new SpeechSynthesisUtterance(value.title + separator + value.text);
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

function read(view) {
  const { lang, chapters, chapter, index, panel, t } = view;
  const chapterUrl = (entry, current = 0) => url({ lang, chapter: entry.id, panel: current });
  const articleHeader = element('header', { class: 'article-header' },
    anchor('← ' + t.back, url({ lang }), 'back'),
    element('p', { class: 'chapter-label' }, t.chapter.replace('{n}', index + 1)),
    element('h1', { tabindex: '-1' }, chapter.title),
    element('div', { class: 'toolbar' },
      element('nav', { class: 'modes', 'aria-label': t.frame },
        anchor(t.all, chapterUrl(chapter), 'button', { 'aria-current': panel ? 'false' : 'page' }),
        anchor(t.single, chapterUrl(chapter, panel || 1), 'button', { 'aria-current': panel ? 'page' : 'false' }),
      ),
      synth && typeof SpeechSynthesisUtterance === 'function' ? speechButton(chapter, lang, t) : null,
    ),
  );
  return element('article', { class: 'reader' },
    articleHeader,
    chapterPanels(view),
    characters(chapter),
    ...chapter.extras.map(appendix),
    chapter.references.length ? element('details', { class: 'appendix' },
      element('summary', {}, chapter.referencesTitle),
      element('ul', {}, ...chapter.references.map((link) =>
        element('li', {}, anchor(link.label, sourceLink(link.url))))),
    ) : null,
    element('nav', { class: 'chapter-nav', 'aria-label': t.chapters },
      index ? anchor('← ' + t.prevChapter, chapterUrl(chapters[index - 1]), 'button') : element('span'),
      index + 1 < chapters.length ? anchor(t.nextChapter + ' →', chapterUrl(chapters[index + 1]), 'button')
        : anchor(t.back + ' ↑', url({ lang }), 'button'),
    ),
  );
}

let jumpToCast = false;
function render(navigate = false) {
  stopSpeech();
  const view = state();
  const { lang, chapter, t, panel } = view;
  document.documentElement.lang = lang;
  document.title = chapter ? chapter.title + ' · ' + t.name : t.name;
  const brand = document.querySelector('#brand');
  brand.textContent = t.name;
  brand.href = url({ lang });
  languages.setAttribute('aria-label', t.language);
  for (const link of languages.querySelectorAll('a')) {
    const selected = link.lang === lang;
    link.href = url({ lang: link.lang, chapter: chapter?.id, panel });
    link.setAttribute('aria-current', selected ? 'true' : 'false');
  }
  app.replaceChildren(...(chapter ? [read(view)] : home(view)));
  const folder = localeFolders[lang];
  footer.replaceChildren(
    anchor(t.markdown, repo + (chapter?.source ?? folder + 'README.md')),
    anchor(t.credits, repo + folder + 'reference/MEDIA.md'),
  );
  if (navigate) {
    if (jumpToCast) {
      document.querySelector('#cast')?.focus();
    } else {
      window.scrollTo(0, 0);
      app.querySelector('h1')?.focus({ preventScroll: true });
    }
    jumpToCast = false;
  }
}

app.addEventListener('click', (event) => {
  if (event.target.closest('[data-jump-to-cast]')) jumpToCast = true;
});
window.addEventListener('hashchange', () => render(true));
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const { lang, chapter, panel } = state();
  if (!panel || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  const next = panel + (event.key === 'ArrowLeft' ? -1 : 1);
  if (next < 1 || next > chapter.panels.length) return;
  event.preventDefault();
  location.hash = url({ lang, chapter: chapter.id, panel: next });
});
render();
