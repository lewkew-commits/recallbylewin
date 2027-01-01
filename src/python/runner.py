"""Runs one notebook cell for recall: output like in Jupyter, German error messages, step table, task checks.

Used in the browser (Pyodide, see src/lib/py.worker.ts) and when the exercises are built and tested.
"""
import ast, base64, builtins, contextlib, io, json, re, sys, warnings

NAME = '<zelle>'
MAX_LINES = 300_000   # executed lines of the learner's code before we call it an endless loop
MAX_FRAMES = 240
MAX_ROUNDS = 40


class TooLong(Exception):
    pass


def _prepare():
    """Make new library versions print and behave like the ones used in the course notebooks."""
    warnings.filterwarnings('ignore')
    np, pd, mpl = (sys.modules.get(m) for m in ('numpy', 'pandas', 'matplotlib'))
    if np:
        np.set_printoptions(legacy='1.25', threshold=60, edgeitems=4, linewidth=74)
    if pd:
        with contextlib.suppress(Exception):
            pd.options.future.infer_string = False


# ---------------------------------------------------------------- showing values

def _plain(v):
    np = sys.modules.get('numpy')
    return v.item() if np and isinstance(v, np.generic) else v


def _num(v):
    if isinstance(v, float):
        return f'{v:.6g}' if v != int(v) or abs(v) > 1e15 else repr(v)
    return repr(v)


def short(v):
    """One-line value for the step table."""
    v = _plain(v)
    if isinstance(v, (bool, int, type(None))):
        return repr(v)
    if isinstance(v, float):
        return _num(v) if v == v and abs(v) != float('inf') else repr(v)
    mod = type(v).__module__.split('.')[0]
    if mod == 'pandas' and hasattr(v, 'shape'):
        return 'Tabelle ' + ' × '.join(map(str, v.shape)) if len(v.shape) == 2 else f'Spalte mit {v.shape[0]} Werten'
    if mod == 'numpy' and hasattr(v, 'shape'):
        s = re.sub(r'\s+', ' ', repr(v)).replace('( ', '(')
        return s if len(s) <= 64 else 'Array ' + ' × '.join(map(str, v.shape))
    if mod == 'sklearn':
        return type(v).__name__
    if isinstance(v, (list, tuple)) and len(v) <= 40:
        b = '[]' if isinstance(v, list) else '()'
        s = b[0] + ', '.join(short(x) for x in v) + b[1]
    else:
        s = repr(v)
    return s if len(s) <= 64 else s[:60] + ' …'


def _cell(v):
    v = _plain(v)
    return f'{v:.6g}' if isinstance(v, float) else str(v)


def show(v):
    """Value of the last line as an output block, like Jupyter does."""
    if v is None:
        return None
    mod = type(v).__module__.split('.')[0]
    if mod in ('matplotlib', 'seaborn') or (isinstance(v, (list, tuple)) and v and all(type(x).__module__.split('.')[0] == 'matplotlib' for x in v)):
        return None
    if mod == 'pandas' and hasattr(v, 'index') and hasattr(v, 'iloc') and getattr(v, 'ndim', 0) in (1, 2):
        part = v.iloc[:8]
        if v.ndim == 1:
            cols, rows = ['', str(v.name if v.name is not None else 'Wert')], [[_cell(i), _cell(x)] for i, x in part.items()]
        else:
            cols = ['', *map(str, v.columns)]
            rows = [[_cell(i), *map(_cell, r)] for i, r in zip(part.index, part.astype(object).values.tolist())]
        note = f'Die ersten 8 von {len(v)} Zeilen' if len(v) > 8 else None
        return dict(k='table', cols=cols, rows=rows, note=note)
    s = repr(v)
    return dict(k='text', t=s if len(s) <= 3000 else s[:3000] + ' …')


def _figures():
    plt = sys.modules.get('matplotlib.pyplot')
    if not plt:
        return []
    out = []
    for n in plt.get_fignums():
        buf = io.BytesIO()
        plt.figure(n).savefig(buf, format='png', dpi=130, bbox_inches='tight', facecolor='#f2f1ec')
        out.append(dict(k='img', src='data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()))
    plt.close('all')
    return out


# ---------------------------------------------------------------- step table

SAFE = (ast.Constant, ast.Name, ast.BinOp, ast.UnaryOp, ast.Compare, ast.BoolOp, ast.Subscript, ast.operator, ast.unaryop, ast.cmpop, ast.boolop, ast.expr_context)


class _Fill(ast.NodeTransformer):
    """Replace names by their current values: erg * a becomes 3 * 4."""

    def __init__(self, ns):
        self.ns, self.hit = ns, False

    def _const(self, node, v):
        v = _plain(v)
        if not isinstance(v, (bool, int, float, str)) or (isinstance(v, str) and len(v) > 20):
            return None
        self.hit = True
        if isinstance(v, float) and v == v and abs(v) < 1e15:
            v = float(f'{v:.6g}')
        return ast.copy_location(ast.Constant(v), node)

    def visit_Name(self, node):
        return (self._const(node, self.ns[node.id]) if node.id in self.ns else None) or node

    def visit_Subscript(self, node):
        if all(isinstance(n, (ast.Subscript, ast.Name, ast.Constant, ast.UnaryOp, ast.USub, ast.BinOp, ast.operator, ast.Tuple, ast.expr_context)) for n in ast.walk(node)):
            with contextlib.suppress(Exception):
                c = self._const(node, eval(compile(ast.Expression(node), NAME, 'eval'), dict(self.ns)))
                if c:
                    return c
        return node


def _calc(node, ns):
    """'3 * 4 = 12' for a simple calculation, otherwise None."""
    if not isinstance(node, (ast.BinOp, ast.Compare, ast.BoolOp, ast.UnaryOp)) or not all(isinstance(n, (*SAFE, ast.Tuple, ast.List)) for n in ast.walk(node)):
        return None
    fill = _Fill(ns)
    import copy
    filled = fill.visit(copy.deepcopy(node))
    if not fill.hit or any(isinstance(n, ast.Name) for n in ast.walk(filled)):
        return None
    try:
        value = eval(compile(ast.Expression(ast.fix_missing_locations(filled)), NAME, 'eval'), {})
    except Exception:
        return None
    logic = isinstance(node, (ast.Compare, ast.BoolOp)) or (isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not))
    return f"{ast.unparse(filled).replace(' ** ', '**')} {'ist' if logic else '='} {short(value)}"


class _Tracer:
    def __init__(self, tree, hidden):
        self.hidden = hidden
        self.n, self.frames, self.prev, self.rounds, self.cur = 0, [], None, [], None
        self.stmts = {}
        for node in ast.walk(tree):
            if isinstance(node, ast.stmt):
                self.stmts.setdefault(node.lineno, node)
        self.loop = next((s for s in tree.body if isinstance(s, ast.For)), None)
        self.before = {}

    def vars(self, ns):
        out = {}
        for k, v in ns.items():
            if k.startswith('_') or k in self.hidden or type(v).__name__ in ('module', 'function', 'type', 'builtin_function_or_method', 'ABCMeta', 'cython_function_or_method'):
                continue
            with contextlib.suppress(Exception):
                out[k] = short(v)
        return out

    def calc(self, line, ns):
        s = self.stmts.get(line)
        if isinstance(s, (ast.Assign, ast.AnnAssign)) and s.value is not None:
            return _calc(s.value, ns)
        if isinstance(s, ast.AugAssign) and isinstance(s.target, ast.Name):
            return _calc(ast.BinOp(ast.Name(s.target.id, ast.Load()), s.op, s.value), ns)
        if isinstance(s, (ast.If, ast.While)):
            return _calc(s.test, ns)
        if isinstance(s, ast.Expr):
            v = s.value
            if isinstance(v, ast.Call) and len(v.args) == 1 and isinstance(v.func, (ast.Attribute, ast.Name)):
                return _calc(v.args[0], ns)
            return _calc(v, ns)
        return None

    def finish(self, ns):
        """The line that ran last is done: store the variables after it."""
        if self.prev is None or len(self.frames) >= MAX_FRAMES:
            return
        line, calc = self.prev
        now = self.vars(ns)
        self.frames.append(dict(line=line, vars=now, calc=calc))
        if self.loop and line > self.loop.lineno and line <= self.loop.end_lineno and self.cur is not None and calc:
            self.cur['calc'].append(calc)

    def close_round(self, ns):
        if self.cur is not None:
            self.cur['vars'] = self.vars(ns)
            self.rounds.append(self.cur)
            self.cur = None

    def __call__(self, frame, event, arg):
        if frame.f_code.co_filename != NAME:
            return None
        if event == 'line':
            self.n += 1
            if self.n > MAX_LINES:
                raise TooLong()
        if frame.f_code.co_name != '<module>':
            return self
        if event not in ('line', 'return'):
            return self
        full = len(self.frames) >= MAX_FRAMES
        if full and event == 'line':
            return self
        ns = frame.f_globals
        self.finish(ns)
        line = frame.f_lineno
        if self.loop:
            if line == self.loop.lineno and event == 'line':
                if self.cur is None and not self.rounds:
                    self.before = self.vars(ns)
                self.close_round(ns)
                self.at_head = True
            elif getattr(self, 'at_head', False):
                self.at_head = False
                if event == 'line' and self.loop.lineno < line <= self.loop.end_lineno:
                    self.cur = dict(calc=[], vars={})
            elif event == 'return':
                self.close_round(ns)
        self.prev = (line, self.calc(line, ns)) if event == 'line' else None
        return self

    def result(self):
        res = dict(frames=self.frames, rounds=None)
        if self.loop and self.rounds:
            loopvars = [n.id for n in ast.walk(self.loop.target) if isinstance(n, ast.Name)]
            changed = [k for k in self.rounds[-1]['vars'] if k not in loopvars and (len({r['vars'].get(k) for r in self.rounds}) > 1 or self.rounds[0]['vars'].get(k) != self.before.get(k))]
            # a helper variable that only repeats the loop value adds nothing
            res['rounds'] = dict(
                loop=loopvars, cols=changed, start=[self.before.get(k, '') for k in changed],
                rows=[dict(i=[r['vars'].get(k, '') for k in loopvars], calc=r['calc'][:4], vals=[r['vars'].get(k, '') for k in changed]) for r in self.rounds[:MAX_ROUNDS]],
                more=max(0, len(self.rounds) - MAX_ROUNDS))
        return res


# ---------------------------------------------------------------- errors in plain German

def explain(e, code):
    """(title, what to do) for an exception. The original message is shown as well."""
    msg = str(e)
    q = re.findall(r"'([^']*)'", msg)
    if isinstance(e, TooLong):
        return 'Der Code hört nicht auf', 'Wahrscheinlich läuft eine Schleife endlos. Prüfe bei while, ob die Bedingung irgendwann False wird.'
    if 'NotFitted' in type(e).__name__:
        return 'Das Modell ist noch nicht trainiert', 'Ruf zuerst .fit(X, y) auf, danach predict oder score.'
    if isinstance(e, TabError):
        return 'Einrückung gemischt', 'Nimm für jede Einrückung vier Leerzeichen, nicht einmal Tab und einmal Leerzeichen.'
    if isinstance(e, IndentationError):
        if 'expected an indented block' in msg:
            return 'Hier fehlt die Einrückung', 'Nach einer Zeile mit Doppelpunkt (for, if, else) gehört der nächste Teil vier Leerzeichen nach rechts.'
        return 'Die Einrückung passt nicht', 'Zeilen, die zusammengehören, müssen genau gleich weit links beginnen.'
    if isinstance(e, SyntaxError):
        if "expected ':'" in msg:
            return 'Es fehlt ein Doppelpunkt', 'Zeilen mit for, if oder else enden immer mit einem Doppelpunkt.'
        if 'was never closed' in msg:
            return 'Eine Klammer ist noch offen', f'Zur Klammer {q[0] if q else ""} fehlt das Gegenstück.'
        if 'unmatched' in msg or 'does not match' in msg:
            return 'Eine Klammer passt nicht', 'Zähle die Klammern in der Zeile: Zu jeder offenen gehört genau eine geschlossene derselben Sorte.'
        if 'unterminated string' in msg:
            return 'Ein Text ist nicht zu Ende', "Texte beginnen und enden mit einem Anführungszeichen, zum Beispiel 'Ende'."
        if "Maybe you meant '=='" in msg or 'cannot assign to' in msg:
            return 'Ein oder zwei Gleichheitszeichen?', 'Mit = speicherst du etwas: links der Name, rechts der Wert. Mit == vergleichst du.'
        if 'forgot a comma' in msg:
            return 'Hier fehlt etwas dazwischen', 'Oft ist es ein Komma oder ein Rechenzeichen.'
        line = (code.split('\n')[(e.lineno or 1) - 1:] or [''])[0].strip()
        if '___' in code or re.search(r'=\s*(#.*)?$', line) or re.search(r'\bin\s*:', line):
            return 'Hier fehlt noch ein Teil', 'In dieser Zeile ist noch eine Lücke. Ergänze, was dort stehen soll.'
        return 'Python versteht diese Zeile nicht', 'Schau auf Doppelpunkt, Klammern, Kommas und Anführungszeichen.'
    if isinstance(e, NameError):
        n = q[0] if q else ''
        if re.fullmatch(r'_+', n):
            return 'Hier ist noch eine Lücke', 'Ersetze ___ durch deinen Code.'
        fixes = dict(np='import numpy as np', pd='import pandas as pd', sns='import seaborn as sns', plt='import matplotlib.pyplot as plt')
        if n in fixes:
            return f'{n} ist noch nicht geladen', f'Schreib ganz oben: {fixes[n]}'
        if n in ('true', 'false', 'none'):
            return 'Gross und klein zählt', f'In Python schreibt man {n.capitalize()}.'
        near = [x for x in re.findall(r'[A-Za-z_]\w*', code) if x.lower() == n.lower() and x != n]
        if near:
            return f'{n} gibt es nicht', f'Gross und klein zählt. Meinst du {near[0]}?'
        return f'Python kennt {n} nicht', 'Entweder ein Tippfehler, oder du hast unter diesem Namen noch nichts gespeichert. Texte brauchen Anführungszeichen.'
    if isinstance(e, ModuleNotFoundError):
        return 'Dieses Paket gibt es hier nicht', 'Ist der Name richtig geschrieben? Im Kurs brauchst du numpy, pandas, seaborn, matplotlib und sklearn.'
    if isinstance(e, ImportError):
        return 'Das gibt es in diesem Paket nicht', 'Prüfe die Schreibweise nach import, auch gross und klein.'
    if isinstance(e, FileNotFoundError):
        return 'Diese Datei gibt es nicht', 'Verfügbar sind iris.csv, SimData.csv, DefaultData.csv und day.csv. Der Name gehört in Anführungszeichen.'
    if isinstance(e, KeyError):
        return f'{msg} gibt es nicht', 'Diesen Spaltennamen oder Schlüssel gibt es nicht. Prüfe gross und klein und die Schreibweise. Mehrere Spalten brauchen doppelte Klammern: daten[[...]].'
    if isinstance(e, IndexError) and 'only integers' in msg:
        return 'Das ist keine Position', 'In der eckigen Klammer braucht es eine ganze Zahl. max liefert den Wert, argmax die Position.'
    if isinstance(e, IndexError):
        return 'Diese Position gibt es nicht', 'Gezählt wird ab 0. Bei 5 Werten ist die letzte Position 4.'
    if isinstance(e, ZeroDivisionError):
        return 'Durch 0 geteilt', 'Schau, welche Variable unter dem Bruchstrich gerade 0 ist.'
    if isinstance(e, AttributeError):
        n = q[-1] if q else ''
        if "'list'" in msg and n in ('mean', 'sum', 'max', 'min', 'argmax', 'std'):
            return f'Eine Liste kann kein .{n}()', f'Mach zuerst ein Array daraus: np.array(...).{n}()'
        if 'NoneType' in msg:
            return 'Hier ist nichts drin', 'append() und fit() verändern etwas, geben bei Listen aber nichts zurück. Schreib nur liste.append(x), ohne liste = davor.'
        return f'.{n} gibt es hier nicht', 'Prüfe die Schreibweise nach dem Punkt.'
    if isinstance(e, TypeError):
        if 'missing' in msg and 'argument' in msg:
            return 'In der Klammer fehlt etwas', 'Die Funktion braucht noch eine Angabe. Zum Trainieren zum Beispiel X und y.'
        if 'unexpected keyword' in msg:
            return f'Die Angabe {q[-1] if q else ""} gibt es nicht', 'Prüfe die Schreibweise des Arguments.'
        if 'not callable' in msg:
            return 'Runde statt eckige Klammer?', 'Runde Klammern rufen eine Funktion auf. Zum Auswählen brauchst du eckige, zum Beispiel a[0] oder daten.loc[...].'
        if 'not subscriptable' in msg:
            return 'Eckige statt runde Klammer?', 'Eckige Klammern wählen etwas aus. Eine Funktion rufst du mit runden auf, zum Beispiel len(a).'
        if 'not iterable' in msg:
            return 'Darüber kann man nicht laufen', 'for braucht eine Liste oder range(...), nicht eine einzelne Zahl.'
        if 'multiply sequence' in msg:
            return 'Mit einer Liste kann man so nicht rechnen', 'Mach zuerst ein Array daraus: np.array(liste).'
        return 'Diese Typen passen nicht zusammen', 'Du mischst zum Beispiel Text und Zahl oder Liste und Zahl. Prüfe, was in den Variablen steckt.'
    if isinstance(e, ValueError):
        if 'Expected 2D array' in msg:
            return 'X muss eine Tabelle sein', 'Bei einem Feature hilft .reshape(-1, 1) oder doppelte Klammern: daten[[...]]. Bei einer einzelnen Vorhersage: predict([[a, b]]).'
        if 'inconsistent numbers of samples' in msg:
            return 'X und y sind nicht gleich lang', 'Zu jeder Zeile in X gehört genau ein Wert in y. Hast du Trainings- und Testdaten gemischt?'
        if 'could not be broadcast' in msg:
            return 'Die Arrays sind nicht gleich lang', 'Elementweise rechnen geht nur, wenn beide gleich viele Werte haben.'
        if 'truth value' in msg:
            return 'and ist hier falsch', 'Verknüpfe Spalten oder Arrays mit & und setze jede Bedingung in Klammern: (a > 1) & (b < 5).'
        if 'unpack' in msg:
            return 'Die Anzahl Namen passt nicht', 'Links vom = müssen so viele Namen stehen, wie rechts Werte kommen. train_test_split liefert vier.'
        if 'features, but' in msg:
            return 'Die Anzahl Features passt nicht', 'Das Modell braucht bei der Vorhersage gleich viele Werte pro Zeile wie beim Training.'
        return 'Mit diesem Wert geht es nicht', 'Die Meldung unten sagt, welcher Wert stört.'
    if type(e).__name__ == 'IndexingError' or 'IndexError' in type(e).__name__:
        return 'Die Auswahl passt nicht', 'Bei loc steht zuerst die Zeile, dann nach dem Komma die Spalte.'
    return 'Etwas ging schief', 'Lies die Meldung unten, sie nennt meist das Problem.'


def _error(e, code, offset=0):
    title, hint = explain(e, code)
    line = e.lineno if isinstance(e, SyntaxError) else None
    if line is None:
        tb = e.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == NAME:
                line = tb.tb_lineno
            tb = tb.tb_next
    raw = '' if isinstance(e, TooLong) else f'{type(e).__name__}: {str(e).strip()}'.split('\n')[0][:220]
    return dict(title=title, hint=hint, line=line, raw=raw)


# ---------------------------------------------------------------- checks

def _helpers(code, tree, out, last):
    names = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)} | {n.attr for n in ast.walk(tree) if isinstance(n, ast.Attribute)}
    names |= {a.name.split('.')[-1] for n in ast.walk(tree) if isinstance(n, (ast.Import, ast.ImportFrom)) for a in n.names}
    kinds = {type(n).__name__ for n in ast.walk(tree)}
    args = {k.arg for n in ast.walk(tree) if isinstance(n, ast.Call) for k in n.keywords}

    def nah(a, b, tol=1e-6):
        if isinstance(a, (int, float)) and isinstance(b, (int, float)):  # works without numpy
            return abs(a - b) <= tol * max(1, abs(b))
        import numpy as np
        a, b = np.asarray(a), np.asarray(b)
        if a.shape != b.shape:
            return False
        if a.dtype.kind in 'OUS' or b.dtype.kind in 'OUS':
            return bool((a == b).all())
        return bool(np.allclose(a.astype(float), b.astype(float), atol=tol, rtol=tol))

    def nutzt(*what):
        m = {'for': 'For', 'if': 'If', 'while': 'While', 'else': None}
        return all((m[w] in kinds) if m.get(w) else (w in names or w in args) for w in what)

    def zeigt(v, tol=1e-4):
        """The value was printed or is the last line of the cell."""
        if isinstance(v, str):
            return last == v or v in out
        if last is not None:
            with contextlib.suppress(Exception):
                if nah(last, v, tol):
                    return True
        try:
            return any(abs(float(x) - float(v)) <= tol * max(1, abs(float(v))) for x in re.findall(r'-?\d+(?:\.\d+)?(?:e-?\d+)?', out))
        except Exception:
            return False

    return dict(nah=nah, nutzt=nutzt, zeigt=zeigt, _out=out, _last=last, _src=code)


def _check(checks, ns, helpers):
    """First failing check wins, later ones usually depend on it."""
    env = {**ns, **helpers}
    for expr, msg in checks:
        try:
            ok = bool(eval(expr, env))
        except NameError as e:
            n = re.findall(r"'([^']*)'", str(e))
            return dict(ok=False, msg=f'Die Variable {n[0]} gibt es noch nicht. Speichere dein Ergebnis unter genau diesem Namen.')
        except Exception:
            ok = False
        if not ok:
            return dict(ok=False, msg=msg)
    return dict(ok=True, msg='')


# ---------------------------------------------------------------- entry point

def run(code, setup='', checks=None, trace=True):
    code = re.sub(r'(?m)^(\s*)%.*$', r'\1pass', code.replace('\t', '    ').replace('\u00a0', ' ').replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"'))
    res = dict(out=[], error=None, check=None, trace=None)
    ns = {'__name__': '__main__', '__builtins__': builtins}
    if 'matplotlib' in sys.modules or 'matplotlib' in code + setup or 'seaborn' in code + setup:
        import matplotlib
        matplotlib.use('agg')
        matplotlib.rcParams.update({'figure.figsize': (6, 4), 'font.size': 11, 'axes.facecolor': '#f2f1ec'})
    buf, last, tree, tracer = io.StringIO(), None, None, None
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            for m in ('numpy', 'pandas'):
                if m in code + setup:
                    __import__(m)
            _prepare()
            if setup:
                exec(compile(setup, '<setup>', 'exec'), ns)
        _prepare()
        hidden = set(ns)
        tree = ast.parse(code, NAME)
        body, tail = list(tree.body), None
        if body and isinstance(body[-1], ast.Expr):
            tail = ast.Assign([ast.Name('_', ast.Store())], body[-1].value)
            ast.copy_location(tail, body[-1])
            ast.copy_location(tail.targets[0], body[-1])
        prog = compile(ast.Module(body[:-1] + [tail] if tail else body, []), NAME, 'exec')
        tracer = _Tracer(tree, hidden)
        old = sys.gettrace()
        with contextlib.redirect_stdout(buf):
            sys.settrace(tracer)
            try:
                exec(prog, ns)
            finally:
                sys.settrace(old)
        last = ns.get('_') if tail else None
    except BaseException as e:
        if isinstance(e, KeyboardInterrupt):
            raise
        res['error'] = _error(e, code)
    text = buf.getvalue()
    if text:
        res['out'].append(dict(k='text', t=text.rstrip('\n') if len(text) < 6000 else text[:6000] + '\n…'))
    if not res['error']:
        block = show(last)
        if block:
            res['out'].append(block)
    figs = _figures()
    res['out'] += figs
    if trace and tracer:
        res['trace'] = tracer.result()
    if checks and not res['error']:
        h = _helpers(code, tree, text, last)
        h['_bild'] = len(figs) > 0
        res['check'] = _check(checks, ns, h)
    return res


def run_json(code, setup, checks, trace=True):
    return json.dumps(run(code, setup, json.loads(checks) if checks else None, trace), ensure_ascii=False)
