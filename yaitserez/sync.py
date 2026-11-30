"""Синхронизация камеры и микрофона через взаимную корреляцию.

Грубый поиск выбирает запись микрофона, короткие окна по длине видео
находят скачки смещения. Для коротких записей есть дополнительное уточнение.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field

import numpy as np
from scipy import fft as sfft
from scipy.signal import correlate

from .i18n import L
from .media import MediaInfo, load_audio

COARSE_SR = 2000
FINE_SR = 16000
MAX_CAM_SPAN = 600.0  # для грубого поиска хватает 10 минут звука камеры
LOCAL_SR = 4000


@dataclass
class SyncResult:
    mic_index: int | None  # индекс файла микрофона или None
    offset: float  # время_микрофона = время_видео + offset
    confidence: float
    ok: bool
    points: list[dict] = field(default_factory=list)

    def mapping(self) -> dict:
        return {"mic": self.mic_index, "offset": self.offset, "confidence": self.confidence, "ok": self.ok}


def sync_sections(clip: dict, start: float, end: float):
    """Intervals on the video clock, each with a constant microphone offset."""
    offset = clip["sync"]["offset"]
    for point in clip.get("sync_points") or ():
        boundary = point["start"]
        if boundary >= end:
            break
        if boundary > start:
            yield start, boundary, offset
            start = boundary
        offset = point["offset"]
    if start < end:
        yield start, end, offset


def _prep(x: np.ndarray) -> np.ndarray:
    x = x.astype(np.float32, copy=False)
    if x.size:
        x = x - x.mean()
    s = float(np.std(x)) + 1e-9
    return np.clip(x / s, -6, 6).astype(np.float32)


def sample_alignment(clip: dict, mic: dict, at: float, offset: float) -> dict:
    """Waveforms and a local comparison around the selected source frame."""
    sr, radius = 4000, 4
    start = max(0, at - 2)
    length = min(6, clip["duration"] - start)
    cam = load_audio(clip["path"], sr, start, length) if clip["has_audio"] else np.empty(0)
    mic_start = start + offset - radius
    window = length + 2 * radius
    ext = (load_audio(mic["path"], sr, mic_start, window)
           if mic_start + window > 0 and mic_start < mic["duration"] else np.empty(0))

    def peaks(samples):
        return np.max(np.abs(samples[:len(samples) // 40 * 40].reshape(-1, 40)), axis=1).round(4).tolist()

    suggestion = None
    if len(cam) >= sr and len(ext) >= len(cam) and np.std(cam) > 1e-5:
        x = cam - cam.mean()
        ab = correlate(ext, x, mode="valid")
        squares = np.r_[0, np.cumsum(ext.astype(np.float64) ** 2)]
        energy = np.maximum(squares[len(x):] - squares[:-len(x)], 1e-12)
        scores = np.abs(ab) / (np.linalg.norm(x) * np.sqrt(energy))
        best = int(np.argmax(scores))
        others = scores.copy()
        others[max(0, best - sr // 20):best + sr // 20 + 1] = 0
        if scores[best] >= 0.18 and scores[best] > others.max() * 1.15:
            suggestion = round(offset - radius + best / sr, 4)
    return {"camera": peaks(cam), "mic": peaks(ext), "start": start,
            "micStart": mic_start, "length": length, "suggestion": suggestion}


def _phat(R: np.ndarray) -> np.ndarray:
    mag = np.abs(R)
    R /= mag + 1e-3 * (float(mag.mean()) + 1e-12)
    return R


def _peak(corr: np.ndarray, valid: np.ndarray, sr: int) -> tuple[int, float]:
    if not valid.any():
        return 0, 0.0
    c = np.where(valid, corr, -np.inf)
    k = int(np.argmax(c))
    vals = corr[valid]
    mu, sd = float(vals.mean()), float(vals.std()) + 1e-12
    z = (corr[k] - mu) / sd
    w = int(0.05 * sr)
    c[max(0, k - w): k + w + 1] = -np.inf
    z2 = (float(np.max(c)) - mu) / sd if np.isfinite(np.max(c)) else 0.0
    # уверенность: высота пика с поправкой на то, насколько он выделяется среди остальных
    conf = float(z * min(1.0, 2 * (z - z2) / max(z, 1e-6)))
    return k, conf


class MicBank:
    """Спектры файлов микрофона считаются один раз и переиспользуются для всех клипов."""

    def __init__(self, mics: list[MediaInfo], max_cam: float):
        self.items = []
        cam_n = int(min(max_cam, MAX_CAM_SPAN) * COARSE_SR) + COARSE_SR
        for m in mics:
            x = _prep(load_audio(m.path, COARSE_SR))
            n = sfft.next_fast_len(len(x) + cam_n, real=True)
            self.items.append((len(x), n, sfft.rfft(x, n, workers=-1)))

    def coarse(self, cam: np.ndarray) -> list[tuple[float, float]]:
        out = []
        for mlen, n, X in self.items:
            R = _phat(X * np.conj(sfft.rfft(cam, n, workers=-1)))
            corr = sfft.irfft(R, n, workers=-1)
            lags = np.arange(n)
            lags = np.where(lags > n - len(cam), lags - n, lags)
            min_ov = min(2 * COARSE_SR, len(cam) // 2)
            valid = (lags > -len(cam) + min_ov) & (lags < mlen - min_ov)
            k, conf = _peak(corr, valid, COARSE_SR)
            out.append((lags[k] / COARSE_SR, conf))
        return out


def _refine(video: MediaInfo, mic: MediaInfo, offset: float) -> float:
    span = min(40.0, video.duration)
    vs = max(0.0, video.duration / 2 - span / 2)
    cam = _prep(load_audio(video.path, FINE_SR, vs, span))
    ms = vs + offset - 0.5
    mic_x = _prep(load_audio(mic.path, FINE_SR, ms, span + 1.0))
    if len(cam) < FINE_SR // 2 or len(mic_x) < FINE_SR // 2:
        return offset
    n = sfft.next_fast_len(len(mic_x) + len(cam), real=True)
    corr = sfft.irfft(_phat(sfft.rfft(mic_x, n) * np.conj(sfft.rfft(cam, n))), n)
    lags = np.arange(n)
    lags = np.where(lags > n - len(cam), lags - n, lags)
    valid = np.abs(lags - int(0.5 * FINE_SR)) <= int(0.1 * FINE_SR)
    c = np.where(valid, corr, -np.inf)
    k = int(np.argmax(c))
    frac = 0.0
    if 0 < k < n - 1:
        y0, y1, y2 = corr[k - 1], corr[k], corr[k + 1]
        d = y0 - 2 * y1 + y2
        if abs(d) > 1e-12:
            frac = float(np.clip(0.5 * (y0 - y2) / d, -0.5, 0.5))
    return ms + (lags[k] + frac) / FINE_SR - vs


def _local_match(camera, mic, camera_start: int, mic_start: int, at: float, span: float,
                 offset: float, radius: float) -> float | None:
    sr = LOCAL_SR
    start = max(camera_start, round((at - span / 2) * sr))
    x = camera[start - camera_start:start - camera_start + round(span * sr)]
    low = max(mic_start, start + round((offset - radius) * sr))
    high = min(mic_start + len(mic), start + round((offset + radius) * sr) + len(x))
    y = mic[low - mic_start:high - mic_start]
    if len(x) < sr / 2 or high - low < len(x) or np.std(x) < 1e-5:
        return None
    x = x - x.mean()
    norm = np.linalg.norm(x)
    z = y.astype(np.float64)
    sums = np.r_[0, np.cumsum(z)]
    squares = np.r_[0, np.cumsum(z * z)]
    energy = (squares[len(x):] - squares[:-len(x)]
              - (sums[len(x):] - sums[:-len(x)]) ** 2 / len(x))
    scores = np.abs(correlate(y, x, mode="valid")) / (norm * np.sqrt(np.maximum(energy, 1e-10)))
    best = int(np.argmax(scores))
    peak = float(scores[best])
    scores[max(0, best - sr // 25):best + sr // 25 + 1] = 0
    if peak < 0.20 or peak < 1.18 * scores.max():
        return None
    return (low + best - start) / sr


def _runs(matches, tolerance=0.045):
    """Discard isolated peaks, then merge consistent observations across short quiet stretches."""
    def group(rows):
        result = []
        for row in rows:
            if not result or abs(row[1] - float(np.median([x[1] for x in result[-1][-9:]]))) > tolerance:
                result.append([])
            result[-1].append(row)
        return result

    groups = group(matches)
    return group([row for run in groups if len(run) >= 2 for row in run])


def _track_offsets(video: MediaInfo, mic: MediaInfo, seed: float, cancelled) -> tuple[float, list[dict]] | None:
    """Compare short windows along the recording and put cuts between confirmed offsets."""
    if video.duration < 5:
        return None
    radius, sr = 10.0, LOCAL_SR

    def probe(lo, hi, step, span):
        a = max(0.0, lo - span / 2)
        b = min(video.duration, hi + span / 2)
        c0 = round(a * sr)
        m0 = max(0, c0 + round((seed - radius) * sr))
        m1 = min(round(mic.duration * sr), round((b + seed + radius) * sr))
        if cancelled() or m1 <= m0:
            return []
        camera = load_audio(video.path, sr, c0 / sr, b - c0 / sr)
        audio = load_audio(mic.path, sr, m0 / sr, (m1 - m0) / sr)
        matches = []
        for at in np.arange(lo, hi + 1e-6, step):
            if cancelled():
                break
            offset = _local_match(camera, audio, c0, m0, at, span, seed, radius)
            if offset is not None:
                matches.append((float(at), offset))
        return matches

    matches = []
    for start in range(0, int(np.ceil(video.duration)), 180):
        if cancelled():
            return None
        end = min(start + 178.0, video.duration - 0.75)
        if end >= start + 2:
            matches.extend(probe(start + 2.0, end, 4.0, 3.0))
    initial = _runs(matches)
    if not initial:
        if matches and video.duration <= 12:
            return float(np.median([x[1] for x in matches])), []
        return None

    # The longer windows find stable regions. Shorter windows around their
    # boundaries recover brief steps and locate the break more precisely.
    dense = []
    for left, right in zip(initial, initial[1:]):
        lo, hi = left[-1][0], right[0][0]
        if hi - lo <= 32:
            dense.extend(probe(lo + 0.125, hi - 0.125, 0.25, 1.0))
    groups = _runs(sorted(matches + dense))
    if not groups:
        groups = initial
    fps = video.fps or 25
    offset = round(float(np.median([row[1] for row in groups[0]])), 4)
    points = []
    for left, right in zip(groups, groups[1:]):
        boundary = round((left[-1][0] + right[0][0]) * fps / 2) / fps
        next_offset = round(float(np.median([row[1] for row in right])), 4)
        if 0 < boundary < video.duration and abs(next_offset - (points[-1]["offset"] if points else offset)) >= 0.04:
            points.append({"start": round(boundary, 4), "offset": next_offset})
    return offset, points


def sync_videos(videos: list[MediaInfo], mics: list[MediaInfo], progress=None, threshold: float = 7.0,
                cancelled=lambda: False) -> list[SyncResult]:
    if not mics:
        return [SyncResult(None, 0.0, 0.0, False) for _ in videos]
    if progress:
        progress(0.0, L("Читаю звук с микрофона", "Reading microphone audio"))
    bank = MicBank(mics, max((v.duration for v in videos), default=60.0))
    done = [0]

    def one(v: MediaInfo) -> SyncResult:
        if not v.has_audio or cancelled():
            return SyncResult(None, 0.0, 0.0, False)
        # для очень длинных клипов берём середину — этого с запасом хватает для поиска
        span = min(v.duration, MAX_CAM_SPAN)
        start = max(0.0, (v.duration - span) / 2)
        cam = _prep(load_audio(v.path, COARSE_SR, start, span))
        if not cam.size:
            return SyncResult(None, 0.0, 0.0, False)
        cands = bank.coarse(cam)
        best = int(np.argmax([c for _, c in cands]))
        off, conf = cands[best]
        off -= start
        ok = conf >= threshold
        points = []
        if ok:
            try:
                tracked = _track_offsets(v, mics[best], off, cancelled)
                if tracked is not None:
                    off, points = tracked
                elif not cancelled() and v.duration < 12:
                    off = _refine(v, mics[best], off)
                else:
                    ok = False   # Не подтверждённая по записи пара уступает звуку камеры.
            except (RuntimeError, OSError):
                ok = False
        done[0] += 1
        if progress:
            progress(done[0] / len(videos), L(f"Синхронизировано {done[0]} из {len(videos)}",
                                              f"Synced {done[0]} of {len(videos)}"))
        return SyncResult(best if ok else None, float(off), float(conf), ok, points)

    # FFT внутри уже многопоточный; 3 клипа параллельно — чтобы ffmpeg и FFT шли одновременно
    with ThreadPoolExecutor(max_workers=3) as ex:
        results = list(ex.map(one, videos))
    return results
