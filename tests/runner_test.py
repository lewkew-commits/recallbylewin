"""Tests for src/python/runner.py. Run: python3 tests/runner_test.py (needs numpy)."""
import pathlib, sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'src/python'))
from runner import run

def text(r): return '\n'.join(b['t'] for b in r['out'] if b['k'] == 'text')

# output like a notebook cell
assert text(run('a = 3\nprint(a)\na + 1')) == '3\n4'
assert text(run('import numpy as np\nnp.array([1, 2]).mean()')) == '1.5'
assert run('a = 1')['out'] == []
assert run('%matplotlib inline\n1')['error'] is None

# every round of a loop, with the numbers filled in
r = run('erg = 1\nfor a in [3, 11]:\n    if a < 10:\n        erg = erg * a\n    else:\n        erg = erg + a\nerg')['trace']['rounds']
assert r['cols'] == ['erg'] and r['start'] == ['1']
assert [x['calc'] for x in r['rows']] == [['3 < 10 ist True', '1 * 3 = 3'], ['11 < 10 ist False', '3 + 11 = 14']]
assert [x['vals'] for x in r['rows']] == [['3'], ['14']]
assert [x['vals'] for x in run('b = []\nfor i in range(2):\n    b.append(i + 1)')['trace']['rounds']['rows']] == [['[1]'], ['[1, 2]']]

# errors name the line and say what to do
for code, line, part in [
    ('for i in range(3)\n    print(i)', 1, 'Doppelpunkt'), ('for i in range(3):\nprint(i)', 2, 'Einrückung'), ('a = (1 + 2', 1, 'Klammer'),
    ('a = 1\nb = summme', 2, 'summme'), ('a = ___', 1, 'Lücke'), ('a = [1, 2]\na[2]', 2, 'Position'), ("d = {'a': 1}\nd['b']", 2, "'b'"),
    ('x = np.array([1])', 1, 'geladen'), ('while True:\n    a = 1', None, 'hört nicht auf'), ('if 1 = 1:\n    pass', 1, 'Gleichheitszeichen'),
    ('a = true', 1, 'Gross und klein'), ('[1, 2].mean()', 1, 'Liste'),
]:
    e = run(code)['error']
    assert e and part in e['title'] and line in (None, e['line']), (code, e)

# checks: first failure is reported, a missing variable is named, hard-coded results can be refused
checks = [["nutzt('for')", 'Schleife fehlt'], ['s == 3', 'falsch']]
assert run('s = 0\nfor i in range(3):\n    s = s + i', checks=checks)['check'] == dict(ok=True, msg='')
assert run('s = 3', checks=checks)['check']['msg'] == 'Schleife fehlt'
assert 'Variable s' in run('for i in [1]:\n    pass', checks=checks)['check']['msg']
print('runner ok')
