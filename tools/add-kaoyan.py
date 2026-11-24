#!/usr/bin/env python3
"""给 B 站参赛版加考研词库：从 ECDICT 里取带 ky 标记的词，写进 js/exam-words.js。

    python3 -I tools/add-kaoyan.py /path/to/ecdict.csv

取释义的办法和主仓库的 scripts/import-ecdict-exams.py 一样（直接用它的 candidates）。
一个词如果四级、六级、雅思、托福词库里已经有，就沿用那里的释义（那些是按参考词表挑过、人工改过的）；
没有的取 ECDICT 的第一个义项，没人工看过。
"""
import csv, importlib.util, json, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAIN = ROOT.parent / '单词岔路口' / 'scripts' / 'import-ecdict-exams.py'
spec = importlib.util.spec_from_file_location('ecdict_import', MAIN)
base = importlib.util.module_from_spec(spec); spec.loader.exec_module(base)

target = ROOT / 'js' / 'exam-words.js'
src = target.read_text(encoding='utf-8')
data = json.loads(re.search(r'^const DATA = (.*);$', src, re.M).group(1))
stats = json.loads(re.search(r'^export const EXAM_BANK_STATS = (.*);$', src, re.M).group(1))
known = {}
for bank in ('cet4', 'cet6', 'ielts', 'toefl'):
    for word, meaning, part in data[bank]:
        known.setdefault(word, (meaning, part))

# 取第一个义项取歪了的，人工改过（2026-11-24 把没复用到的 106 个过了一遍）。
FIXES = {
    'amplifier': '放大器', 'clone': '克隆', 'gut': '肠道', 'kilo': '千克', 'prosecutor': '检察官', 'mortality': '死亡率',
    'stereotyped': '老套的', 'spicy': '辛辣的', 'zip': '拉链', 'zoom': '变焦', 'pickup': '皮卡', 'redundancy': '冗余',
    'optimize': '优化', 'syndrome': '综合征', 'temperamental': '喜怒无常的', 'connotation': '内涵', 'innovate': '创新',
    'bin': '垃圾箱', 'realise': '意识到', 'narrate': '叙述', 'affiliation': '隶属', 'juggle': '杂耍', 'muted': '柔和的',
    'acrobat': '杂技演员', 'doctorate': '博士学位', 'lad': '小伙子', 'housework': '家务', 'neurology': '神经学',
    'paradoxical': '矛盾的', 'sophomore': '大二学生', 'apprehensive': '忧虑的', 'genealogist': '系谱学家',
    'thriftless': '浪费的', 'noteworthy': '值得注意的', 'rut': '车辙', 'repression': '压制',
}
SKIP = {'rape'}  # 平台上有未成年人，这个词不出题

rows, count = {}, Counter()
with open(sys.argv[1], encoding='utf-8', newline='') as stream:
    for raw in csv.DictReader(stream):
        if 'ky' not in (raw['tag'] or '').split():
            continue
        count['tagged'] += 1
        word = raw['word'].lower()
        if not base.WORD_RE.fullmatch(word):
            count['excluded_headword'] += 1; continue
        if word in SKIP:
            count['skipped'] += 1; continue
        if word in known:
            rows[word] = [word, *known[word]]; count['reused'] += 1; continue
        options = base.candidates(raw['translation'] or '')
        if not options:
            count['excluded_gloss'] += 1; continue
        rows[word] = [word, FIXES.get(word, options[0][0]), options[0][1]]; count['fixed' if word in FIXES else 'first_sense'] += 1
count['playable'] = len(rows)
data = {'kaoyan': sorted(rows.values()), **{k: v for k, v in data.items() if k != 'kaoyan'}}
stats = {'kaoyan': dict(count), **{k: v for k, v in stats.items() if k != 'kaoyan'}}
src = re.sub(r'^const DATA = .*;$', lambda m: 'const DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';', src, flags=re.M)
src = re.sub(r'^export const EXAM_BANK_STATS = .*;$', lambda m: 'export const EXAM_BANK_STATS = ' + json.dumps(stats, ensure_ascii=False, separators=(',', ':')) + ';', src, flags=re.M)
if "kaoyan: '考研'" not in src:
    src = src.replace("const LABELS = { cet4:", "const LABELS = { kaoyan: '考研', cet4:")
target.write_text(src, encoding='utf-8')
print(dict(count))
by_pos = Counter(r[2] for r in rows.values()); print(dict(by_pos))

