"""Построение монтажа: какие куски каких клипов идут на таймлайн.

Паузы. На каждой склейке остаётся пауза заданной длины. Откуда она берётся, решает настройка:
по умолчанию — из конца клипа ПЕРЕД склейкой (договорил и чуть помолчал), а следующий клип
начинается почти сразу перед словом — так удобно делать J-cut и не захватывается вдох.

Вдохи. Вдох — шум без низких частот голоса. В паузах такие участки не попадают в монтаж,
а короткая пауза с вдохом внутри разрезается, даже если она короче порога.

Слова. Отдельные слова можно вырезать, не трогая фразу: мат, «э-э / м-м», свой список, ручные правки.
"""
from __future__ import annotations

from .sync import sync_sections

import re
from bisect import bisect_right

import numpy as np

from .takes import is_profane, norm

ENV_FPS = 100  # частота огибающей громкости

FILLERS = {"э", "ээ", "эээ", "э-э", "э-э-э", "эм", "эмм", "м", "мм", "ммм", "м-м", "хм", "а-а", "uh", "um", "uhm", "erm", "hmm"}


def envelope(audio16k: np.ndarray) -> np.ndarray:
    """Громкость в дБ, 100 значений в секунду."""
    hop = 16000 // ENV_FPS
    n = len(audio16k) // hop
    if n == 0:
        return np.full(1, -100.0, dtype=np.float32)
    frames = audio16k[: n * hop].reshape(n, hop)
    rms = np.sqrt(np.mean(frames.astype(np.float64) ** 2, axis=1) + 1e-12)
    return (20 * np.log10(rms)).astype(np.float32)


PEAK_FPS = 200


def peaks(audio16k: np.ndarray) -> bytes:
    """Пики волны для дорожки A1, как в Premiere: 200 значений в секунду, 0–255 (мягкая кривая,
    чтобы тихая речь тоже была видна)."""
    hop = 16000 // PEAK_FPS
    n = len(audio16k) // hop
    if n == 0:
        return b"\0"
    p = np.abs(audio16k[: n * hop].reshape(n, hop)).max(axis=1)
    v = np.clip(p, 0.0, 1.0) ** 0.6 * 255.0
    return v.astype(np.uint8).tobytes()


_VAD = None


def voice_prob(audio16k: np.ndarray) -> np.ndarray | None:
    """Вероятность голоса от нейросети Silero VAD (она уже есть внутри faster-whisper), 0…255,
    100 значений в секунду. Голос — 0,9…1, вдох и дыхание в микрофон — 0,2…0,6, тишина — около нуля.
    Четыре часа записи — секунд двадцать на процессоре."""
    global _VAD
    try:
        if _VAD is None:
            from faster_whisper.vad import get_vad_model
            _VAD = get_vad_model()
        n = len(audio16k) // 512 * 512
        if n == 0:
            return None
        p = _VAD(np.ascontiguousarray(audio16k[:n], dtype=np.float32)).reshape(-1)   # по 32 мс
    except Exception:  # noqa: BLE001 — без нейросети работаем по громкости и спектру
        return None
    frames = int(len(audio16k) * ENV_FPS // 16000)
    idx = np.minimum((np.arange(frames) * (16000 / ENV_FPS) / 512).astype(np.int64), len(p) - 1)
    return np.clip(p[idx] * 255.0, 0, 255).astype(np.uint8)


def periodicity(audio16k: np.ndarray) -> np.ndarray:
    """Насколько звук периодичен (есть высота тона), 0…1, 100 значений в секунду.
    У голоса 0,5–0,8; у вдоха, дыхания в микрофон, щелчков и мычания сквозь нос — ниже.
    Считается автокорреляцией на 50 кадрах в секунду и растягивается вдвое — быстро и для часов записи."""
    hop, win = 320, 512
    n = max(0, (len(audio16k) - win) // hop + 1)
    out = np.zeros(max(n, 1), dtype=np.float16)
    if n == 0:
        return np.repeat(out, 2)
    d = np.diff(audio16k.astype(np.float32), prepend=np.float32(0.0))   # без гула и ветра в микрофоне
    w = np.hanning(win).astype(np.float32)
    for s in range(0, n, 20000):
        m = min(20000, n - s)
        idx = (np.arange(m)[:, None] + s) * hop + np.arange(win)[None, :]
        f = np.fft.rfft(d[idx] * w, 1024, axis=1)
        r = np.fft.irfft(np.abs(f) ** 2, axis=1)[:, :240]
        out[s:s + m] = (r[:, 40:230].max(axis=1) / (r[:, 0] + 1e-9)).astype(np.float16)
    return np.repeat(out, 2)


def lowband(audio16k: np.ndarray) -> np.ndarray:
    """Доля энергии 80–900 Гц (основа голоса) в полосе 80–8000 Гц, 100 значений в секунду.
    У голоса она высокая, у вдоха (шум) — низкая."""
    hop, win = 160, 512
    n = max(0, (len(audio16k) - win) // hop + 1)
    out = np.zeros(max(n, 1), dtype=np.float16)
    if n == 0:
        return out
    window = np.hanning(win).astype(np.float32)
    lo = slice(int(80 / 31.25), int(900 / 31.25) + 1)
    al = slice(int(80 / 31.25), win // 2 + 1)
    step = 20000
    x = np.ascontiguousarray(audio16k.astype(np.float32))
    for s in range(0, n, step):
        m = min(step, n - s)
        idx = (np.arange(m)[:, None] + s) * hop + np.arange(win)[None, :]
        spec = np.abs(np.fft.rfft(x[idx] * window, axis=1)) ** 2
        out[s:s + m] = (spec[:, lo].sum(1) / (spec[:, al].sum(1) + 1e-12)).astype(np.float16)
    return out


def speech_threshold(env: np.ndarray) -> float:
    floor = float(np.percentile(env, 15))
    peak = float(np.percentile(env, 95))
    return floor + max(6.0, 0.3 * (peak - floor))


UNVOICED = set("сшфхчцщктпsfhkptc")


VAD_VOICE = 190     # 0,75: нейросеть уверена — голос
VAD_BREATH = 165    # меньше 0,65: звук не голос (вдох, дыхание, щелчок)


def strong_level(env: np.ndarray) -> float:
    """Громкость, с которой начинается настоящий голос (выше вдохов, мычания и шума комнаты)."""
    floor = float(np.percentile(env, 15))
    peak = float(np.percentile(env, 95))
    return floor + max(15.0, 0.42 * (peak - floor))


def tighten_words(ws: list[dict], env: np.ndarray, low: np.ndarray, per: np.ndarray | None = None,
                  vad: np.ndarray | None = None) -> list[dict]:
    """Whisper иногда растягивает слово на секунды: прячет в него вдох и «ам» перед фразой или
    долгую паузу после брошенного дубля. По звуку возвращаем слову настоящие границы."""
    if not len(env):
        return ws
    lowf = low.astype(np.float32)
    strong = strong_level(env)
    n = min(len(env), len(lowf))
    voiced = (env[:n] > strong) & (lowf[:n] >= 0.55)
    if vad is not None:   # «ам» нейросеть считает голосом — это нам и нужно: ищем разрывы между звуками речи
        n = min(n, len(vad))
        voiced = voiced[:n] & (vad[:n] >= VAD_VOICE)
    out = [dict(w) for w in ws]
    for k, w in enumerate(out):
        letters = sum(ch.isalpha() for ch in w["w"])
        lim = min(0.3 + 0.1 * letters, 1.6)
        if w["e"] - w["s"] <= lim + 0.25:
            continue
        a, b = max(0, int(w["s"] * ENV_FPS)), min(n, int(w["e"] * ENV_FPS) + 1)
        segs, start = [], None
        for i in range(a, b):
            if voiced[i] and start is None:
                start = i
            elif not voiced[i] and start is not None:
                segs.append([start, i]); start = None
        if start is not None:
            segs.append([start, b])
        clusters = []
        for s0, e0 in segs:
            if clusters and s0 - clusters[-1][1] < 30:   # разрыв меньше 0,3 с — то же слово
                clusters[-1][1] = e0
            else:
                clusters.append([s0, e0])
        if not clusters:
            continue
        prev = out[k - 1] if k > 0 else None
        glued_prev = prev is not None and w["s"] - prev["e"] < 0.06
        if len(clusters) == 1:   # одно слово и долгая тишина вокруг: обрезаем растянутый край
            if glued_prev:
                w["e"] = round(min(w["e"], clusters[0][1] / ENV_FPS + 0.15), 3)
            else:
                w["s"] = round(max(w["s"], clusters[0][0] / ENV_FPS - 0.15), 3)
            continue
        if glued_prev:   # слово продолжает речь — оно в начале, дальше пауза (брошенный дубль)
            w["e"] = round(min(w["e"], clusters[0][1] / ENV_FPS + 0.08), 3)
        else:            # перед словом — вдох или «ам», само слово в конце
            w["s"] = round(max(w["s"], clusters[-1][0] / ENV_FPS - 0.12), 3)
    return out


def breath_params(sens: float) -> tuple[float, float, int]:
    """Чувствительность 0…1 → (на сколько дБ громче тишины, макс. доля низких частот, мин. длина в кадрах по 10 мс)."""
    sens = min(max(sens, 0.0), 1.0)
    return 8.0 - 6.0 * sens, 0.35 + 0.32 * sens, int(round(13 - 9 * sens))


def detect_breaths(env: np.ndarray, low: np.ndarray, spans: list[tuple[float, float]],
                   sens: float = 0.6, per: np.ndarray | None = None, vad: np.ndarray | None = None) -> list[tuple[float, float]]:
    """Участки-вдохи между словами: громче тишины, но без голоса (нет низких частот или нет высоты тона)."""
    n = min(len(env), len(low))
    if per is not None:
        n = min(n, len(per))
    if n == 0:
        return []
    db, low_max, min_len = breath_params(sens)
    floor = float(np.percentile(env[:n], 15))
    cand = (env[:n] > floor + db) & (low[:n].astype(np.float32) < low_max)
    if vad is not None:
        n = min(n, len(vad))
        cand = (env[:n] > floor + db) & (vad[:n] < VAD_BREATH)
    elif per is not None:
        strong = strong_level(env[:n])
        cand |= (env[:n] > floor + db + 2) & (per[:n].astype(np.float32) < 0.3) & (env[:n] < strong + 4)
    inside = np.zeros(n, dtype=bool)
    for s, e in spans:  # внутри слов — не вдох (это шипящие и т. п.)
        a, b = max(0, int((s - 0.03) * ENV_FPS)), min(n, int((e + 0.03) * ENV_FPS) + 1)
        inside[a:b] = True
    cand &= ~inside
    out, start, hole = [], None, 0
    for i in range(n):
        if cand[i]:
            if start is None:
                start = i
            hole = 0
        elif start is not None:
            hole += 1
            if hole > 3:
                end = i - hole + 1
                if end - start >= min_len:
                    out.append((start / ENV_FPS, end / ENV_FPS))
                start, hole = None, 0
    if start is not None and n - start >= min_len:
        out.append((start / ENV_FPS, n / ENV_FPS))
    return out


WAVE_DROP = 24.0     # край слова — где волна на столько дБ тише самого громкого места слова…
WAVE_FLOOR = 20.0    # …но не ближе этого к шуму комнаты: вдохи и шорохи остаются ниже
MIN_REMOVED = 0.15   # ради меньшей экономии паузу не режем: такие склейки приходилось сращивать руками
BREATH_GAP = 0.05    # пауза с вдохом длиннее заданной хотя бы на столько — вдох вырезаем
HEAD = 0.04          # запас перед словом на склейке


class Wave:
    """Начало и конец слова только по форме волны — так, как их видно глазами на дорожке.

    Время из распознавания гуляет на 100–300 мс, поэтому оно лишь подсказывает, где искать слово.
    Порог один на слово, отсчитан от его собственной громкости, и одинаков для начала и конца.
    """

    GAP = 9      # тишина до 90 мс внутри слова — смычка («т», «к», «п»), слово не кончилось
    MIN = 2      # всплеск короче 20 мс — щелчок

    def __init__(self, env: np.ndarray, words: list[dict]):
        self.env = env
        self.fallback = set()
        self.words = words        # слова этого клипа по порядку
        self.floor = float(np.percentile(env, 15)) if len(env) else -100.0

    def _thr(self, s: int, e: int) -> float | None:
        core = self.env[max(0, s - 5):max(e + 5, s + 5)]
        if not len(core):
            return None
        peak = float(np.percentile(core, 95))
        if peak < self.floor + 14:
            return None      # здесь тишина — распознавание промахнулось, волна не поможет
        thr = max(peak - WAVE_DROP, self.floor + WAVE_FLOOR)
        return thr if thr < peak - 6 else max(peak - 10.0, self.floor + 6.0)   # слово сказано совсем тихо

    def _span(self, i: int) -> tuple[int, int]:
        """Где искать слово. «И», «а», «но» распознавание помечает отрезком в 40 мс — расширяем его до
        настоящей длины слога, не залезая к соседям."""
        w = self.words[i]
        s, e = int(w["s"] * ENV_FPS), int(w["e"] * ENV_FPS)
        if e - s < 15:
            a = int(self.words[i - 1]["e"] * ENV_FPS) if i > 0 else 0
            b = int(self.words[i + 1]["s"] * ENV_FPS) if i + 1 < len(self.words) else len(self.env)
            s, e = max(s - 8, min(s, a)), min(e + 10, max(e, b))
        return s, e

    def islands(self, a: int, b: int, thr: float) -> list[list[int]]:
        """Участки звука громче порога в [a, b)."""
        a, b = max(0, a), min(len(self.env), b)
        k = np.flatnonzero(self.env[a:b] > thr) + a
        if not len(k):
            return []
        br = np.flatnonzero(np.diff(k) > self.GAP)
        out = [[int(x), int(y) + 1] for x, y in zip(np.r_[k[0], k[br + 1]], np.r_[k[br], k[-1]])]
        return [x for x in out if x[1] - x[0] >= self.MIN]

    def _seam(self, a: int, b: int) -> int:
        """Слова слиты: режем в самом тихом месте у стыка."""
        a, b = max(0, a), min(len(self.env), b)
        return a + int(np.argmin(self.env[a:b])) if b > a + 1 else a

    def _guard(self, i: int, step: int, edge=None, threshold=None) -> float:
        """Follow speech through a truncated search window, with a bounded noise margin."""
        word = self.words[i]
        at = word["s" if step < 0 else "e"]
        other = i + step
        neighbour = self.words[other] if 0 <= other < len(self.words) else None
        bound = at + step * 1.4
        if neighbour:
            limit = neighbour["e" if step < 0 else "s"]
            bound = at + step * max(0, min(1.4, (limit - at) * step))
        if edge is None:
            self.fallback.add((i, step))
            return max(0.0, at + step * min(0.08, abs(bound - at)))
        # Search outwards only while connected. The low threshold protects
        # unvoiced endings. Do not chase isolated clicks in the next pause.
        room = round((bound * ENV_FPS - edge) * step)
        if room < 2:
            return edge / ENV_FPS
        view = self.env[edge:edge + room] if step > 0 else self.env[max(0, edge - room):edge][::-1]
        truncated = (edge - at * ENV_FPS) * step >= (29 if step < 0 else 49)
        # With no truncation, extend only if sound continues at the edge.
        # This avoids moving an otherwise clean cut to a nearby breath.
        quiet = max(self.floor + 11, threshold - 12)
        if not truncated and (len(view) < 2 or min(view[:2]) <= quiet):
            return edge / ENV_FPS
        # With a close neighbour, a low threshold can bridge the inter-word
        # trough and pull the previous syllable into a cut. Stop at that trough.
        if neighbour and abs(bound - at) < .35:
            quiet = max(quiet, threshold - 3)
        last = 0
        if not truncated and step > 0:
            view = view[:12]
        for j, level in enumerate(view):
            if j - last >= (self.GAP if truncated or step < 0 else 3):
                break
            if level > quiet and j and view[j - 1] > quiet:
                last = j + 1
        return (edge + step * last) / ENV_FPS

    def end(self, i: int) -> float:
        w = self.words[i]
        nx = self.words[i + 1] if i + 1 < len(self.words) else None
        s, e = self._span(i)
        thr = self._thr(s, e)
        if thr is None:
            return self._guard(i, 1)
        lim = min(e + 50, int(nx["s"] * ENV_FPS) + 8) if nx else e + 50
        isl = self.islands(s - 5, max(lim, s + 5), thr)
        # звук сразу за словом, который кончился до следующего слова, — это его протянутый хвост («в-в-в», «к-э»)
        ns = int(nx["s"] * ENV_FPS) if nx else e + 50
        isl = [x for x in isl if x[0] < e - 2 or (x[0] < e + 15 and x[1] < ns - 3)] or isl[:1]
        if not isl:
            return self._guard(i, 1)
        k = isl[-1][1]
        if nx and k >= lim - 1 and lim < e + 50:
            k = self._seam(max(s + 3, int(nx["s"] * ENV_FPS) - 12), int(nx["s"] * ENV_FPS) + 12)
        else:
            k = round(self._guard(i, 1, k, thr) * ENV_FPS)
        return max(k / ENV_FPS, w["s"] + 0.03)

    def start(self, i: int) -> float:
        w = self.words[i]
        pv = self.words[i - 1] if i > 0 else None
        s, e = self._span(i)
        thr = self._thr(s, e)
        if thr is None:
            return self._guard(i, -1)
        lim = max(s - 30, int(pv["e"] * ENV_FPS) - 8) if pv else s - 30
        isl = self.islands(min(lim, e - 5), e + 5, thr)
        isl = [x for x in isl if x[1] > s + 2] or isl[-1:]
        # отдельный тихий звук перед словом — вдох или щелчок, а не слово
        while len(isl) > 1 and isl[1][0] - isl[0][1] > 12 \
                and self.env[isl[0][0]:isl[0][1]].max() < self.env[isl[1][0]:isl[1][1]].max() - 10:
            isl.pop(0)
        if not isl:
            return self._guard(i, -1)
        k = isl[0][0]
        if pv and k <= lim + 1 and lim > s - 30:
            k = self._seam(int(pv["e"] * ENV_FPS) - 12, min(e - 3, int(pv["e"] * ENV_FPS) + 12))
        else:
            k = round(self._guard(i, -1, k, thr) * ENV_FPS)
        return min(k / ENV_FPS, w["e"] - 0.03)

    def sound_after(self, t: float, limit: float, thr: float) -> float:
        """Где после t снова начинается звук (не дальше limit)."""
        isl = self.islands(int(t * ENV_FPS) + 2, int(limit * ENV_FPS), thr)
        return min(limit, isl[0][0] / ENV_FPS) if isl else limit


def effective_status(p: dict, overrides: dict) -> str:
    return overrides.get(str(p["id"]), p["auto"])


def _protect_speech_edge(env, vad, floor, cut, limit, direction, *, fps=None, adjacent=False):
    """Move a cut off clearly voiced audio to a nearby verified pause."""
    if vad is None:
        return cut
    n = min(len(env), len(vad))
    k = round(cut * ENV_FPS)
    if k < 5 or k + 5 > n:
        return cut
    loud = max(-42.0, floor + 12.0)
    # Only between consecutive retained words, allow a weak consonant
    # immediately before a sustained vowel. Never relax a take boundary.
    release = (adjacent and direction > 0 and k >= 8 and k + 14 <= n
               and np.min(vad[k-8:k+14]) >= 200
               and np.count_nonzero(env[k:k+14] > loud) >= 12)
    if not release and any(np.count_nonzero((env[a:b] > loud) & (vad[a:b] >= 180)) < 3
                           for a, b in ((k - 5, k), (k, k + 5))):
        return cut
    # Limit travel to the pause, not the extra samples needed to verify
    # it. The verification window must still fit before the next range.
    room = round((limit - cut) * direction * ENV_FPS)
    quiet = max(-52.0, floor + 10.0)
    for d in range(2, min(55, room - 9) + 1):
        j = k + direction * d
        a, b = (j, j + 9) if direction > 0 else (j - 8, j + 1)
        if a < 0 or b > n:
            break
        if np.max(vad[a:b]) > 150:
            continue
        if np.max(env[a:b]) >= quiet and not (
                release and np.max(env[a:b]) < quiet + 5 and np.median(env[a:b]) < quiet):
            continue
        edge = (j + 2 * direction) / ENV_FPS
        if fps:
            edge = round(edge * fps) / fps
        if a / ENV_FPS <= edge <= b / ENV_FPS and (edge - limit) * direction <= 0:
            return edge
    return cut


def word_cut_reasons(analysis: dict, settings: dict, word_overrides: dict | None = None) -> dict[int, str]:
    """{индекс слова: причина} для слов, которые вырезаются сами по себе."""
    words = analysis["words"]
    out: dict[int, str] = {}
    use_takes = settings.get("drop_bad_takes", True)
    for i, w in enumerate(words):
        if w["cut"] and use_takes:
            out[i] = "repeat"
        elif settings.get("cut_profanity", True) and is_profane(w["n"]):
            out[i] = "profanity"
        elif settings.get("cut_fillers", True) and (w["n"] in FILLERS or re.fullmatch(r"(э+|м+|хм+|а+м+|э+м+|аа+|ы+м*)(-[аэм]+)*", w["n"])):
            out[i] = "filler"
    # свой список слов и фраз
    patterns = [[norm(x) + ("*" if x.endswith("*") else "") for x in str(p).split() if norm(x)] for p in settings.get("cut_words", []) or []]
    patterns = [p for p in patterns if p]
    if patterns:
        n = len(words)
        for i in range(n):
            for pat in patterns:
                k = len(pat)
                if i + k <= n and all(_match(words[i + j]["n"], pat[j]) for j in range(k)) \
                        and len({words[i + j]["phrase"] for j in range(k)}) == 1:
                    for j in range(k):
                        out[i + j] = "custom"
    for k, v in (word_overrides or {}).items():
        k = int(k)
        if v == "cut":
            out[k] = "manual"
        elif v == "keep":
            out.pop(k, None)
    return out


def _match(word: str, pat: str) -> bool:
    """«блин*» — по началу слова, иначе точное совпадение (без учёта регистра и ё)."""
    return word.startswith(pat[:-1]) if pat.endswith("*") else word == pat


def build_plan(analysis: dict, settings: dict, overrides: dict, word_overrides: dict | None = None,
               trims: dict | None = None) -> dict:
    """Склейки по звуковой волне.

    У каждого куска речи есть «ядро» — от начала голоса до конца голоса (по волне, не по тексту),
    и «чистая тишина» вокруг: до соседних слов и до вдохов. На каждой склейке остаётся одна и та же
    пауза `pause`: её набираем из чистой тишины в конце предыдущего куска и/или перед следующим
    (настройка pause_place; «auto» — так, чтобы не захватить вдох). pause < 0 — наезд: склейка
    случается раньше, чем договорено.
    """
    clips = analysis["clips"]
    words = analysis["words"]
    phrases = analysis["phrases"]
    remove_silence = settings.get("remove_silence", True)
    keep_alts = settings.get("keep_alternates", True)
    cut_breaths = settings.get("cut_breaths", True)
    sens = float(settings.get("breath_sens", 0.6))
    breath_split = settings.get("breath_mode", "all") != "edges"   # «edges»: вдохи режем только между дублями
    pause = float(settings.get("pause", settings.get("keep_pause", 0.25)))
    place = settings.get("pause_place", "auto")
    equalize = settings.get("equalize", True)
    pos_pause = max(pause, 0.0)
    if equalize:
        max_pause = pos_pause + MIN_REMOVED   # чуть более длинную естественную паузу не трогаем
    else:
        max_pause = max(float(settings.get("max_pause", 0.5)), pos_pause + 0.02)

    overrides = {str(k): v for k, v in overrides.items()}
    status = {p["id"]: effective_status(p, overrides) for p in phrases}
    cut_words = word_cut_reasons(analysis, settings, word_overrides)

    keep_words = {int(k) for k, v in (word_overrides or {}).items() if v == "keep"}
    by_id = {p["id"]: p for p in phrases}
    for i, why in list(cut_words.items()):
        if why != "repeat":
            continue
        pid = words[i]["phrase"]
        phrase = by_id[pid]
        if (overrides.get(str(pid)) == "main" or
                (words[i]["cut"] == "restart" and status.get(phrase.get("review")) != "main")):
            del cut_words[i]

    lows = analysis.get("low") or []
    breaths: dict[int, list] = {}
    cache = analysis.setdefault("_breaths", {})
    for ci in range(len(clips)):
        if ci < len(lows):
            pers = analysis.get("per") or []
            per = pers[ci] if ci < len(pers) else None
            vads = analysis.get("vad") or []
            vad = vads[ci] if ci < len(vads) else None
            if cut_breaths:
                key = (ci, round(sens, 2))
                if key not in cache:
                    spans = [(w["s"], w["e"]) for w in words if w["clip"] == ci]
                    cache[key] = detect_breaths(analysis["env"][ci], lows[ci], spans, sens, per, vad)
                breaths[ci] = cache[key]
    starts = {ci: [b[0] for b in v] for ci, v in breaths.items()}

    def breath_in(ci: int, a: float, b: float):
        if ci not in breaths:
            return None
        lst = breaths[ci]
        k = max(0, bisect_right(starts[ci], a) - 1)
        while k < len(lst) and lst[k][0] < b:
            if lst[k][1] > a:
                return lst[k]
            k += 1
        return None

    # Поиск по волне, с запасом на случай ненадёжной огибающей.
    waves = analysis.setdefault("_wave", {})
    first_of: dict[int, int] = {}
    for i, w in enumerate(words):
        first_of.setdefault(w["clip"], i)
    for ci, base in first_of.items():
        if ci not in waves:
            waves[ci] = Wave(analysis["env"][ci], [w for w in words if w["clip"] == ci])
    on_cache = analysis.setdefault("_wave_on", {})
    off_cache = analysis.setdefault("_wave_off", {})

    def word_on(i: int) -> float:
        if i not in on_cache:
            ci = words[i]["clip"]
            on_cache[i] = waves[ci].start(i - first_of[ci])
        return on_cache[i]

    def word_off(i: int) -> float:
        if i not in off_cache:
            ci = words[i]["clip"]
            off_cache[i] = waves[ci].end(i - first_of[ci])
        return off_cache[i]

    def connected(i: int, j: int) -> bool:
        # Long timestamp drift can put a proposed silence cut inside a
        # syllable. Never remove sustained voice between adjacent kept words.
        wave = waves[words[i]["clip"]]
        lo, hi = round(word_off(i) * ENV_FPS), round(word_on(j) * ENV_FPS)
        if hi <= lo or hi - lo > ENV_FPS:
            return False
        section = wave.env[max(0, lo):hi]
        if len(section) < 6:
            return False
        # Noisy camera audio can bury unvoiced consonants below the absolute
        # gate. For closely timed words, require a real stretch of room tone.
        if words[j]["s"] - words[i]["e"] < .15 and not breath_in(words[i]["clip"], lo / ENV_FPS, hi / ENV_FPS):
            quiet = section < wave.floor + 6
            if len(quiet) >= 10 and not np.any(np.convolve(quiet, np.ones(10), "valid") == 10):
                return True
        return float(np.mean(section > wave.floor + WAVE_FLOOR)) >= 0.5

    def runs_for(selected) -> list[list[int]]:
        """Непрерывные куски речи. Кусок рвётся на вырезанном слове, на паузе длиннее порога и на вдохе."""
        runs, cur = [], []
        for i in selected:
            if i in cut_words:
                continue
            w = words[i]
            prev = words[cur[-1]] if cur else None
            if prev is not None and i == cur[-1] + 1 and w["clip"] == prev["clip"] and (
                not remove_silence or (word_on(i) - word_off(cur[-1]) <= max_pause and not (
                    cut_breaths and breath_split and word_on(i) - word_off(cur[-1]) > pos_pause + BREATH_GAP
                    and breath_in(w["clip"], word_off(cur[-1]), word_on(i)))) or connected(cur[-1], i)
            ):
                cur.append(i)
            else:
                if cur:
                    runs.append(cur)
                cur = [i]
        if cur:
            runs.append(cur)
        return runs

    def restart_head(run, onset, release, vad):
        # A late transcript can put the first short word of a repeated
        # opening on the previous take's last syllable. Require an exact
        # repeated prefix, overlapping acoustic bounds and a separate lull.
        i = run[0]
        if (len(run) < 4 or len(words[i]["n"]) > 2 or release - onset < .12
                or i in keep_words or str(words[i]["phrase"]) in overrides
                or f'i:{words[i]["clip"]}:{i}' in (trims or {})):
            return onset
        following = word_on(i + 1)
        if not .18 < following - release < .8:
            return onset
        prefix = [words[j]["n"] for j in run[:4]]
        if not any(words[j]["clip"] == words[i]["clip"]
                   and all(status[x["phrase"]] != "main" for x in words[j:i])
                   and [x["n"] for x in words[j:j+4]] == prefix
                   for j in range(max(0, i - 12), i - 3)):
            return onset
        a, b = round(release * ENV_FPS), round(following * ENV_FPS)
        if a < 10 or b > len(vad) or np.median(vad[a-10:a]) < 180:
            return onset
        if np.max(vad[a+4:b]) < 100:
            return following
        return onset

    def core(run: list[int]) -> dict:
        """Ядро куска (голос по волне) и границы чистой тишины вокруг него."""
        first, last = words[run[0]], words[run[-1]]
        ci = first["clip"]
        dur = clips[ci]["duration"]
        prev_w = words[run[0] - 1] if run[0] > 0 and words[run[0] - 1]["clip"] == ci else None
        next_w = words[run[-1] + 1] if run[-1] + 1 < len(words) and words[run[-1] + 1]["clip"] == ci else None
        wave = waves[ci]
        lo = word_off(run[0] - 1) if prev_w is not None else 0.0
        hi = word_on(run[-1] + 1) if next_w is not None else dur
        s0 = max(word_on(run[0]), 0.0)
        e0 = min(word_off(run[-1]), dur)
        vads = analysis.get("vad") or []
        vad = vads[ci] if ci < len(vads) else None

        def speech_islands(start, end):
            # Reject short transients and room noise in the unassigned gap.
            return [(a / ENV_FPS, b / ENV_FPS) for a, b in wave.islands(
                    round(start * ENV_FPS), round(end * ENV_FPS), wave.floor + WAVE_FLOOR)
                    if b - a >= 10 and b <= len(vad) and np.median(vad[a:b]) >= 150]

        if vad is not None and remove_silence:
            if (prev_w and status[prev_w["phrase"]] != "main" and status[first["phrase"]] == "main"
                    and run[0] - 1 not in keep_words):
                s0 = restart_head(run, s0, lo, vad)
            # One numeric token can cover several spoken words. Its ASR
            # span sometimes lands entirely on the preceding or last syllable.
            if re.search(r"\d", last["w"]) and hi - e0 > .35 and last["e"] <= e0 + .12:
                for start, end in speech_islands(e0 + .02, min(hi - .1, e0 + 1.4)):
                    if start - e0 > .45 or end >= hi - .11:
                        break
                    e0 = min(dur, end + .06)
                # A unit spoken after a number may be labelled as the
                # following isolated fragment. Keep a voiced release when
                # the supposed split lies inside speech. Respect manual drops.
                if (next_w and not words[run[-1] + 1].get("cut")
                        and run[-1] + 1 not in cut_words and str(next_w["phrase"]) not in overrides
                        and status[next_w["phrase"]] == "bad"
                        and (by_id[next_w["phrase"]].get("reason") or [None])[0] == "unfinished"
                        and len(by_id[next_w["phrase"]]["words"]) == 1
                        and e0 > last["e"] and 0 < hi - e0 < 1):
                    for start, end in speech_islands(e0, min(dur, hi + .9)):
                        if start - e0 > .55 or end >= hi + .89:
                            break
                        e0 = min(dur, end + .06)
            if re.search(r"\d", first["w"]) and s0 - lo > .4:
                for start, end in reversed(speech_islands(max(lo + .1, s0 - 1.4), s0 - .02)):
                    if s0 - end > .25 or start <= lo + .11:
                        break
                    s0 = start
            # At a partial restart, late ASR can label the release of the
            # discarded clause as the first word of the new one. Require a
            # voiced seam, an early release and a separate, strong attack.
            if (prev_w and prev_w.get("cut") == "restart" and run[0] - 1 in cut_words
                    and len(run) == 1 and next_w and first["phrase"] == next_w["phrase"]
                    and lo >= s0 - .04 and e0 < first["e"] - .2 and hi - e0 > .35):
                j = round(s0 * ENV_FPS)
                if j >= 6 and np.min(wave.env[j-6:j]) > wave.floor + 12:
                    attacks = speech_islands(e0 + .04, min(hi + .25, first["e"] + .65))
                    if attacks and attacks[0][0] <= first["e"] + .35:
                        s0, e0 = attacks[0]
        # пауза берётся из тишины рядом; слышимый звук в ней (громкий вдох, стук, чужое слово) не захватываем
        loud = wave.floor + WAVE_FLOOR
        tail_lim = wave.sound_after(e0, min(hi, e0 + 2.0), loud)
        head_lim = min(lo, s0)
        if remove_silence and place == "auto":
            # Never move the head into a previous breath to fill a pause.
            # When the tail is short, use at most a natural lead-in.
            head_lim = max(head_lim, s0 - 0.1)
        if not remove_silence:
            # без удаления тишины: начало и конец клипа сохраняем, паузы внутри не трогаем
            if prev_w is None:
                head_lim = 0.0
            if next_w is None:
                tail_lim = dur
        # где реально начинается и кончается звучание: у глухих согласных («с», «т»…) — с самим согласным
        vstart = s0
        vend = e0
        return {"clip": ci, "s0": round(s0, 3), "e0": round(max(e0, s0 + 0.05), 3),
                "vs": round(vstart, 3), "ve": round(max(vend, vstart + 0.05), 3),
                "hl": round(min(head_lim, s0), 3), "tl": round(max(tail_lim, e0), 3), "words": run,
                "lo": run[0], "hi": run[-1]}

    def distribute(a: dict, b: dict):
        """Пауза на склейке a→b — точно `pause` секунд от конца звучания a до начала звучания b:
        сколько тишины взять из хвоста a и сколько из головы b."""
        if pause < 0:  # наезд: обрываем конец фразы a, b начинается ровно с голоса
            a["out"] = max(a["vs"] + 0.08, a["ve"] + pause)
            b["in"] = b["vs"]
            return
        tail_room = max(0.0, a["tl"] - a["ve"])
        head_room = max(0.0, b["vs"] - b["hl"])
        if place == "head":
            head = min(pause, head_room)
            tail = min(pause - head, tail_room)
        elif place == "split":
            head = min(pause / 2, head_room)
            tail = min(pause - head, tail_room)
            head = min(pause - tail, head_room)
        elif place == "tail":
            tail = min(pause, tail_room)
            head = min(pause - tail, head_room)
        else:  # auto: чуть-чуть перед словом для естественной атаки, остальное — из чистого хвоста
            head = min(HEAD, head_room, pause)
            tail = min(pause - head, tail_room)
            head = min(pause - tail, head_room)
        a["out"] = a["ve"] + tail
        b["in"] = b["vs"] - head

    video = next((c for c in clips if not c.get("audio_only") and c.get("fps_num")), None)
    fps = video["fps_num"] / (video.get("fps_den") or 1) if video else None

    def place_ranges(ranges: list[dict], sequence: bool, *, protect=False):
        for r in ranges:
            r["in"], r["out"] = r["s0"], r["e0"]
        for k, r in enumerate(ranges):
            if not sequence or k == 0:
                r["in"] = r["s0"] - min(min(pos_pause, 0.1) if remove_silence else 0.15, r["s0"] - r["hl"])
                if not remove_silence and r["hl"] == 0.0:
                    r["in"] = 0.0
            if not sequence or k == len(ranges) - 1:
                r["out"] = r["e0"] + min(pos_pause if remove_silence else 0.18, r["tl"] - r["e0"])
                if not remove_silence and r["tl"] >= clips[r["clip"]]["duration"]:
                    r["out"] = clips[r["clip"]]["duration"]
        if sequence:
            for a, b in zip(ranges, ranges[1:]):
                contiguous = a["clip"] == b["clip"] and b["lo"] == a["hi"] + 1 and not any(
                    i in cut_words for i in range(a["hi"] + 1, b["lo"]))
                if not remove_silence and contiguous:
                    a["out"] = b["in"] = b["s0"]  # без удаления тишины соседние куски склеиваются как были
                elif contiguous and b["vs"] - a["ve"] <= pos_pause + 0.02 and pause >= 0:
                    a["out"] = b["in"] = b["vs"]  # пауза и так не длиннее заданной — не режем
                else:
                    distribute(a, b)
        # Quantize the automatic **source** cuts once, on the XML sequence grid.
        # Apply user deltas afterwards. Never quantize a saved manual EDL here.
        for r in ranges:
            if pause >= 0 and remove_silence:
                # A seam against an excluded word may not have spare room.
                r["in"] = min(r["in"], max(r["hl"], r["vs"] - 0.04))
                r["out"] = max(r["out"], min(r["tl"], r["ve"] + 0.04))
            if fps:
                for key in ("in", "out"):
                    r[key] = round(r[key] * fps) / fps
        # ручная подрезка краёв: поправка к автоматике, переживает смену настроек
        if protect and remove_silence and pause >= 0:
            all_vad = analysis.get("vad") or []
            for k, r in enumerate(ranges):
                ci = r["clip"]
                wave = waves[ci]
                vad = all_vad[ci] if ci < len(all_vad) else None
                prev = ranges[k - 1] if k else None
                nxt = ranges[k + 1] if k + 1 < len(ranges) else None
                for side, ix, direction, neighbor, other in (
                    ("in", r["lo"], -1, prev, "out"),
                    ("out", r["hi"], 1, nxt, "in"),
                ):
                    if (str(words[ix]["phrase"]) in overrides
                            or str(ix) in (word_overrides or {}) or ix in (word_overrides or {})
                            or f'{side[0]}:{ci}:{ix}' in (trims or {})):
                        continue
                    limit = (neighbor[other] if neighbor and neighbor["clip"] == ci
                             else 0.0 if direction < 0 else clips[ci]["duration"])
                    adjacent = bool(neighbor and neighbor["clip"] == ci
                                    and ix + direction == neighbor["lo" if direction > 0 else "hi"])
                    # Do not undo a word deletion (including fillers) or
                    # a manual phrase exclusion by extending its neighbor.
                    j = ix + direction
                    if 0 <= j < len(words) and words[j]["clip"] == ci:
                        excluded = words[j]
                        if (cut_words.get(j) not in (None, "repeat")
                                or overrides.get(str(excluded["phrase"])) in ("alt", "bad")):
                            bound = excluded["s" if direction > 0 else "e"]
                            limit = min(limit, bound) if direction > 0 else max(limit, bound)
                    r[side] = _protect_speech_edge(wave.env, vad, wave.floor, r[side], limit,
                                                   direction, fps=fps, adjacent=adjacent)
        for r in ranges:
            if trims and "lo" in r:
                r["in"] += float(trims.get(f"i:{r['clip']}:{r['lo']}", 0.0))
                r["out"] += float(trims.get(f"o:{r['clip']}:{r['hi']}", 0.0))
        for r in ranges:
            r["in"] = round(max(0.0, r["in"]), 3)
            r["out"] = round(min(clips[r["clip"]]["duration"], max(r["out"], r["in"] + 0.05)), 3)

    has_words = {w["clip"] for w in words}
    main_sel = [i for i, w in enumerate(words) if status[w["phrase"]] == "main" or
                (i in keep_words and str(w["phrase"]) not in overrides)]
    main_ranges = [core(r) for r in runs_for(main_sel)]
    main_ranges.sort(key=lambda r: (r["clip"], r["s0"]))
    place_ranges(main_ranges, True, protect=True)
    if settings.get("keep_silent_clips", True):
        for ci, c in enumerate(clips):
            if ci not in has_words:
                main_ranges.append({"clip": ci, "in": 0.0, "out": c["duration"], "words": []})
        main_ranges.sort(key=lambda r: (r["clip"], r["in"]))
    main_ranges = _merge(main_ranges)

    alt_ranges = []
    if keep_alts:
        for p in phrases:
            if status[p["id"]] != "alt":
                continue
            rs = [core(r) for r in runs_for(p["words"])]
            place_ranges(rs, True)
            for rr in rs:
                rr["phrase"] = p["id"]
                alt_ranges.append(rr)

    phrase_ranges = {}
    if settings.get("_with_ranges", True):
        for p in phrases:
            rs = [core(r) for r in runs_for(p["words"])]
            if not rs:
                continue
            place_ranges(rs, True)
            phrase_ranges[str(p["id"])] = [[r["clip"], r["in"], r["out"]] for r in rs]

    t = 0.0
    timeline = []
    for r in main_ranges:
        d = r["out"] - r["in"]
        if d <= 0.04:
            continue
        timeline.append({**_public(r, words), "t": round(t, 3), "kind": "main"})
        t += d
    main_dur = t
    alt_start = None
    if alt_ranges:
        t += float(settings.get("alt_gap", 3.0))
        alt_start = t
        for r in alt_ranges:
            d = r["out"] - r["in"]
            if d <= 0.04:
                continue
            timeline.append({**_public(r, words), "t": round(t, 3), "kind": "alt", "phrase": r["phrase"]})
            t += d

    _attach_screens(analysis, timeline)
    orig = sum(c["duration"] for c in clips)
    n_breaths = sum(len(v) for v in breaths.values())
    return {
        "timeline": timeline,
        "duration": round(t, 3),
        "main_duration": round(main_dur, 3),
        "alt_start": alt_start,
        "statuses": {str(k): v for k, v in status.items()},
        "cut_words": {str(k): v for k, v in cut_words.items()},
        "pr": phrase_ranges,
        "stats": {
            "original": round(orig, 1),
            "result": round(main_dur, 1),
            "bad": sum(1 for v in status.values() if v == "bad"),
            "alt": sum(1 for v in status.values() if v == "alt"),
            "main": sum(1 for v in status.values() if v == "main"),
            "words_cut": len(cut_words),
            "breaths": n_breaths if cut_breaths else 0,
        },
    }


def screen_sections(analysis: dict, clip: dict, start: float, end: float, offset: float):
    """Map a constant-offset camera interval to the covering sections of each extra track."""
    candidates = []
    for i, screen in enumerate(analysis.get("screens") or []):
        sync = screen["sync"]
        if not sync.get("ok") or sync["mic"] != clip["sync"]["mic"]:
            continue
        for a, b, s_offset in sync_sections(screen, 0, screen["duration"]):
            shift = offset - s_offset
            lo, hi = max(start, a - shift), min(end, b - shift)
            if hi > lo:
                candidates.append((lo, hi, screen.get("track", 0), i, shift))
    cuts = sorted({start, end, *(p for lo, hi, *_ in candidates for p in (lo, hi))})
    for a, b in zip(cuts, cuts[1:]):
        mid = (a + b) / 2
        best = {}
        for lo, hi, track, i, shift in candidates:
            if lo <= mid < hi:
                best.setdefault(track, (i, a + shift))
        yield a, b, [[i, at] for i, at in best.values()]


def _attach_screens(analysis: dict, timeline: list[dict]) -> None:
    """Для каждого куска находим тот же момент на каждой дополнительной дорожке (через время микрофона).
    it["scr"] = [[номер файла, время в нём], …] — по одному на дорожку."""
    screens = analysis.get("screens") or []
    if not screens:
        return
    clips = analysis["clips"]
    for it in timeline:
        c = clips[it["clip"]]
        sy = c["sync"]
        if not sy.get("ok"):
            continue
        offset = next(sync_sections(c, it["in"], it["out"]), (0, 0, sy["offset"]))[2]
        mic_t = it["in"] + offset
        dur = it["out"] - it["in"]
        best: dict[int, tuple] = {}
        for si, sc in enumerate(screens):
            ss = sc["sync"]
            if not ss.get("ok") or ss["mic"] != sy["mic"]:
                continue
            s_in = mic_t - ss["offset"]
            cover = min(s_in + dur, sc["duration"]) - max(s_in, 0.0)
            tr = sc.get("track", 0)
            if cover > 0.04 and (tr not in best or cover > best[tr][2]):
                best[tr] = (si, s_in, cover)
        if best:
            it["scr"] = [[v[0], round(v[1], 3)] for _t, v in sorted(best.items())]


def _merge(ranges: list[dict]) -> list[dict]:
    out: list[dict] = []
    for r in ranges:
        if out and out[-1]["clip"] == r["clip"] and r["in"] <= out[-1]["out"] + 0.02:
            out[-1]["out"] = max(out[-1]["out"], r["out"])
            out[-1]["words"] = out[-1]["words"] + r["words"]
            if "hi" in r:
                out[-1]["hi"] = r["hi"]
        else:
            out.append(dict(r))
    return out


def _public(r: dict, words: list[dict]) -> dict:
    phrases = sorted({words[i]["phrase"] for i in r["words"]})
    d = {"clip": r["clip"], "in": r["in"], "out": r["out"], "phrases": phrases}
    if "lo" in r:  # ключи краёв — для ручной подрезки
        d["ki"], d["ko"] = f"i:{r['clip']}:{r['lo']}", f"o:{r['clip']}:{r['hi']}"
    return d
