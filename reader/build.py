"""Build the HTML reader's data from the illustrated Markdown chapters."""

import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'reader/chapters.js'
SCENE_CAST = ROOT / 'reader/scene-cast.json'
LOCALES = {'zh-Hans': ROOT, 'en': ROOT / 'en', 'zh-Hant': ROOT / 'zh-Hant'}
IMAGE = re.compile(r'^!\[(?P<alt>[^\]]+)\]\((?P<src>[^)]+)\)$', re.M)
TITLE = re.compile(r'^### (\d+) · (.+)$')
CARD = re.compile(r'<img src="([^"]+)"[^>]*><br><strong>(.+?)</strong><br><sub>(.+?)</sub>')
LINK = re.compile(r'(?<!!)\[([^\]]+)\]\(([^)]+)\)')


def asset_url(source, url):
    if urlsplit(url).scheme:
        return url
    path, sep, anchor = url.partition('#')
    target = (source.parent / path).resolve() if path else source
    if not target.is_file():
        raise ValueError(f'{source}: missing {url}')
    return target.relative_to(ROOT).as_posix() + sep + anchor


def figure(source, match):
    return {'alt': match['alt'], 'src': asset_url(source, match['src'])}


def parse_chapter(source):
    heading, *sections = re.split(r'^## ', source.read_text(encoding='utf-8'), flags=re.M)
    chapter = {
        'id': source.stem,
        'title': heading.splitlines()[0].removeprefix('# '),
        'source': source.relative_to(ROOT).as_posix(),
        'panels': [],
        'cast': [],
        'extras': [],
        'references': [],
    }
    for block in sections:
        title, body = block.strip().split('\n', 1)
        if body.lstrip().startswith('### '):
            for panel in re.split(r'(?=^### )', body, flags=re.M):
                if not panel.strip():
                    continue
                headline, picture, *paragraphs = re.split(r'\n\n+', panel.strip())
                related = paragraphs.pop() if paragraphs and paragraphs[-1].startswith('[') else ''
                if not paragraphs:
                    raise ValueError(f'{source}: missing narration for {headline}')
                number, label = TITLE.fullmatch(headline).groups()
                chapter['panels'].append({
                    'number': int(number),
                    'section': title,
                    'title': label,
                    'image': figure(source, IMAGE.fullmatch(picture)),
                    'paragraphs': paragraphs,
                    'related': [
                        {'label': name, 'chapter': Path(path).stem}
                        for name, path in LINK.findall(related)
                    ],
                })
        elif cards := CARD.findall(body):
            chapter['castTitle'] = title
            chapter['cast'] = [
                {'name': name, 'image': asset_url(source, img), 'text': text}
                for img, name, text in cards
            ]
        elif all(line.lstrip().startswith('[') for line in body.splitlines() if line.strip()):
            chapter['referencesTitle'] = title
            chapter['references'] = [
                {'label': name, 'url': asset_url(source, path)}
                for name, path in LINK.findall(body)
            ]
        else:
            chapter['extras'].append({
                'title': title,
                'images': [figure(source, match) for match in IMAGE.finditer(body)],
                'text': [
                    {'text': LINK.sub('', line.removeprefix('- ')).replace('**', '').strip(' ·'),
                     'links': [{'label': name, 'url': asset_url(source, path)}
                               for name, path in LINK.findall(line)]}
                    for line in IMAGE.sub('', body).splitlines() if line.strip()
                ],
            })
    numbers = [panel['number'] for panel in chapter['panels']]
    if not numbers or numbers != list(range(1, len(numbers) + 1)) or not chapter['cast']:
        raise ValueError(f'{source}: invalid panel order or missing cast')
    return chapter


def add_scene_cast(chapters, assignment):
    by_key = {Path(card['image']).stem: card['image']
              for chapter in chapters for card in chapter['cast']}
    aliases = assignment['aliases']
    selections_by_chapter = assignment['chapters']
    if set(selections_by_chapter) != {chapter['id'] for chapter in chapters}:
        raise ValueError('Scene cast must cover every chapter')
    if any(key not in by_key or identity not in by_key or identity in aliases
           for key, identity in aliases.items()):
        raise ValueError('Scene cast aliases must point directly to a known profile')
    introduced = set()
    for chapter in chapters:
        selections = selections_by_chapter[chapter['id']]
        if len(chapter['panels']) != len(selections):
            raise ValueError(f"{chapter['id']}: scene cast does not match the number of panels")
        for panel, selection in zip(chapter['panels'], selections):
            if len(selection) != len(set(selection)) or any(key not in by_key for key in selection):
                raise ValueError(f"{chapter['id']} panel {panel['number']}: invalid scene cast")
            panel['participants'] = [by_key[key] for key in selection]
            panel['castImages'] = []
            for key in selection:
                identity = aliases.get(key, key)
                if identity not in introduced:
                    panel['castImages'].append(by_key[key])
                    introduced.add(identity)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Check that data matches Markdown')
    args = parser.parse_args()
    data = {lang: [parse_chapter(path) for path in sorted(folder.glob('chapters/*.md'))]
            for lang, folder in LOCALES.items()}
    signatures = [[(chapter['id'], [panel['image']['src'] for panel in chapter['panels']],
                    [card['image'] for card in chapter['cast']]) for chapter in chapters]
                  for chapters in data.values()]
    if not signatures[0] or any(signature != signatures[0] for signature in signatures[1:]):
        raise ValueError('Chapter, panel, or character images differ across languages')
    assignment = json.loads(SCENE_CAST.read_text(encoding='utf-8'))
    for chapters in data.values():
        add_scene_cast(chapters, assignment)
    serialized = '/* Generated by reader/build.py. */\nwindow.zeldaChapters = '
    serialized += json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
    if args.check:
        if OUTPUT.read_text(encoding='utf-8') != serialized:
            parser.exit(1, 'Run python3 reader/build.py to update reader data.\n')
    else:
        OUTPUT.write_text(serialized, encoding='utf-8')


if __name__ == '__main__':
    main()
