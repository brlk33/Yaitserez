"""Экспорт монтажа в XML (Final Cut Pro 7 XML / xmeml v4).

Этот формат открывают Premiere Pro, DaVinci Resolve, Final Cut Pro 7, Avid (через импорт) и др.
"""
from __future__ import annotations

import os
import re
from urllib.parse import quote
from xml.sax.saxutils import escape

from .i18n import L
from .cutter import screen_sections
from .sync import sync_sections

STD_RATES = [(24000, 1001, 24, True), (30000, 1001, 30, True), (60000, 1001, 60, True)]


def rate_of(num: int, den: int) -> tuple[int, bool, float]:
    """(timebase, ntsc, точное fps)."""
    fps = num / den
    for n, d, tb, ntsc in STD_RATES:
        if abs(fps - n / d) < 0.01:
            return tb, ntsc, n / d
    tb = int(round(fps)) or 25
    return tb, False, float(tb) if abs(fps - tb) < 0.01 else fps


def pathurl(path: str) -> str:
    p = os.path.abspath(path).replace("\\", "/")
    if len(p) > 1 and p[1] == ":":
        drive, rest = p[0], p[2:]
        return "file://localhost/" + drive + "%3a" + quote(rest, safe="/")
    return "file://localhost" + quote(p, safe="/")


def _rate(tb: int, ntsc: bool) -> str:
    return f"<rate><timebase>{tb}</timebase><ntsc>{'TRUE' if ntsc else 'FALSE'}</ntsc></rate>"


def _tc(tb: int, ntsc: bool) -> str:
    return (f"<timecode>{_rate(tb, ntsc)}<string>00:00:00:00</string><frame>0</frame>"
            f"<displayformat>NDF</displayformat></timecode>")


class _Files:
    def __init__(self, tb, ntsc, fps):
        self.tb, self.ntsc, self.fps = tb, ntsc, fps
        self.ids: dict[str, str] = {}

    def ref(self, info: dict) -> str:
        path = info["path"]
        if path in self.ids:
            return f'<file id="{self.ids[path]}"/>'
        fid = f"file-{len(self.ids) + 1}"
        self.ids[path] = fid
        dur = int(round(info["duration"] * self.fps))
        media = ""
        if info.get("has_video"):
            media += (f"<video><samplecharacteristics>{_rate(self.tb, self.ntsc)}<width>{info['width']}</width>"
                      f"<height>{info['height']}</height><pixelaspectratio>square</pixelaspectratio>"
                      f"<fielddominance>none</fielddominance></samplecharacteristics></video>")
        if info.get("has_audio"):
            media += (f"<audio><samplecharacteristics><depth>16</depth><samplerate>{info['sample_rate']}</samplerate>"
                      f"</samplecharacteristics><channelcount>{info['channels']}</channelcount></audio>")
        return (f'<file id="{fid}"><name>{escape(os.path.basename(path))}</name><pathurl>{escape(pathurl(path))}</pathurl>'
                f"{_rate(self.tb, self.ntsc)}<duration>{dur}</duration>{_tc(self.tb, self.ntsc)}<media>{media}</media></file>")


def _ensure_streams(info: dict) -> None:
    """Старые проекты не знают, сколько аудиопотоков в файле — дочитываем."""
    if not info.get("has_audio") or info.get("audio_channels"):
        return
    try:
        from .media import probe
        info["audio_channels"] = probe(info["path"]).audio_channels or [info.get("channels") or 2]
    except Exception:
        info["audio_channels"] = [info.get("channels") or 2]


def _lin(db: float) -> float:
    return min(3.98109, 10 ** (max(-96.0, db) / 20))


def _levels(db, keys: list | None = None) -> str:
    """Громкость клипа (дБ) → фильтр Audio Levels, как его пишет сам Premiere (линейный множитель).
    keys — ключевые кадры [(кадр исходника, дБ), …]."""
    try:
        db = float(db or 0)
    except (TypeError, ValueError):
        return ""
    if abs(db) < 0.05 and not keys:
        return ""
    frames = "".join(f"<keyframe><when>{w}</when><value>{_lin(v):.6f}</value></keyframe>" for w, v in keys or [])
    return ("<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid>"
            "<effectcategory>audiolevels</effectcategory><effecttype>audiolevels</effecttype><mediatype>audio</mediatype>"
            '<parameter authoringApp="PremierePro"><parameterid>level</parameterid><name>Level</name>'
            f"<valuemin>0</valuemin><valuemax>3.98109</valuemax><value>{_lin(db):.6f}</value>{frames}</parameter></effect></filter>")


def _level_at(keys: list, t: float) -> float:
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, a), (t1, b) in zip(keys, keys[1:]):
        if t <= t1:
            return a + (b - a) * (t - t0) / (t1 - t0) if t1 > t0 else b
    return keys[-1][1]


def _vol(item: dict, lane: str, when=None) -> str:
    """Громкость клипа на дорожке: усиление (G) + уровень (линия или ключевые кадры).
    when(t) — кадр исходника этого клипа для времени t основного клипа (для ключевых кадров)."""
    gain = float((item.get("vol") or {}).get(lane) or 0)
    lvl = (item.get("lvl") or {}).get(lane)
    if isinstance(lvl, list) and lvl:
        lvl = sorted((float(t), float(v)) for t, v in lvl)
        a, b = float(item["in"]), float(item["out"])
        if when is None:
            return _levels(gain + _level_at(lvl, a))
        pts = [(a, _level_at(lvl, a))] + [(t, v) for t, v in lvl if a < t < b] + [(b, _level_at(lvl, b))]
        keys, seen = [], set()
        for t, v in pts:
            w = when(t)
            if w not in seen:
                seen.add(w)
                keys.append((w, gain + v))
        return _levels(gain + pts[0][1], keys)
    return _levels(gain + float(lvl or 0))


def _stream_wav(src: dict, k: int, out_dir: str) -> dict:
    """Поток k файла как отдельный источник: первый поток Premiere читает из самого файла, остальные — WAV
    в «<папка XML>/Звук скринкаста/»."""
    if k == 0:
        return src
    from .media import ffmpeg, run

    chans = src.get("audio_channels") or [src.get("channels") or 2]
    folder = os.path.join(out_dir, L("Звук скринкаста", "Screen audio"))
    wav = os.path.join(folder, f"{os.path.splitext(src['name'])[0]} a{k + 1}.wav")
    if not os.path.isfile(wav):
        os.makedirs(folder, exist_ok=True)
        run([ffmpeg(), "-nostdin", "-v", "error", "-y", "-i", src["path"], "-map", f"0:a:{k}",
             "-c:a", "pcm_s16le", wav])
    return {"path": wav, "name": os.path.basename(wav), "duration": src["duration"], "has_video": False,
            "has_audio": True, "sample_rate": src.get("sample_rate") or 48000,
            "channels": chans[k] if k < len(chans) else 2, "stream": k}


def _voice_source(clip: dict, out_dir: str) -> dict:
    """Звук клипа с речью: если речь не в первом потоке — отдельным WAV."""
    voice = clip.get("voice") or 0
    return _stream_wav(clip, voice, out_dir) if voice and clip.get("has_audio") else clip


def _stream_sources(sc: dict, out_dir: str) -> list[dict]:
    """Звук скринкаста: [первый поток из самого файла, остальные непустые — отдельными WAV].
    Premiere из MP4 читает только первый аудиопоток, поэтому дорожки OBS «звук компьютера» и т. п.
    вынимаем в «<папка XML>/Звук скринкаста/». Пустые (тишина) пропускаем."""
    if not sc.get("has_audio"):
        return []
    out = [sc]
    chans = sc.get("audio_channels") or [sc.get("channels") or 2]
    if len(chans) < 2:
        return out
    from .media import ffmpeg, run
    silent = sc.setdefault("silent_streams", {})
    for k in range(1, len(chans)):
        if str(k) not in silent:
            p = run([ffmpeg(), "-nostdin", "-vn", "-i", sc["path"], "-map", f"0:a:{k}", "-af", "volumedetect",
                     "-f", "null", "-"])
            txt = p.stderr.decode("utf-8", "replace")
            mx = re.search(r"max_volume:\s*(-?[\d.]+|-inf) dB", txt)
            silent[str(k)] = (mx is None) or mx.group(1) == "-inf" or float(mx.group(1)) < -60
        if silent[str(k)]:
            continue
        src = _stream_wav(sc, k, out_dir)
        if os.path.isfile(src["path"]):
            out.append(src)
    return out


def _track(items: list[str], channels: int) -> str:
    kind = "Mono" if channels == 1 else "Stereo"
    return (f'<track currentExplodedTrackIndex="0" totalExplodedTrackCount="1" premiereTrackType="{kind}">'
            f"<enabled>TRUE</enabled><locked>FALSE</locked>{''.join(items)}</track>")


def _frame_ranges(items, clips, fps, alt_gap):
    """Quantize absolute preview boundaries once, before splitting sync sections.

    Source times and timeline positions have different origins. Balance the
    rounding error across both source edges, keeping the allocated length.
    Never mutate the preview or the saved manual EDL.
    """
    cursor = 0.0
    in_alts = False
    for item in items:
        if item["kind"] == "alt" and not in_alts:
            if cursor:
                cursor += alt_gap
            in_alts = True
        # Older plans omit t. Newer plans can carry intentional gaps.
        start = item.get("t", cursor)
        if abs(start - cursor) < .000501:
            start = cursor  # plan positions are stored to milliseconds
        duration = item["out"] - item["in"]
        if duration <= 0:
            continue
        cursor = start + duration
        at = round(round(start * fps, 8))
        length = round(round(cursor * fps, 8)) - at
        if length <= 0:
            continue
        center = (item["in"] + item["out"]) * fps / 2
        last = round(clips[item["clip"]]["duration"] * fps)
        first = max(0, min(round(center - length / 2), last - length))
        shift = first / fps - item["in"]
        yield {**item, "_frame": at, "in": first / fps, "out": (first + length) / fps,
               "scr": [[i, s + shift] for i, s in item.get("scr") or []]}


def _edited_audio(main, clips, mics, files, tb, ntsc, fps, F, out_dir="."):
    """Encode independent audio edits and native constant-power transitions on A1."""
    # A J/L edit cannot cross an empty stretch of the sequence.
    groups = []
    for item in main:
        if not groups or item["_frame"] != end:
            groups.append([])
        groups[-1].append(item)
        end = item["_frame"] + F(item["out"]) - F(item["in"])
    tracks, channels = [], set()
    for i, group in enumerate(groups):
        rows, used = _audio_group(group, clips, mics, files, tb, ntsc, fps, F, out_dir, i)
        tracks.extend(rows)
        channels.update(used)
    return tracks, channels


def _audio_group(main, clips, mics, files, tb, ntsc, fps, F, out_dir, group):
    cursor = main[0]["_frame"]
    cuts, positions, fades = [cursor], [], [None] * len(main)
    for item in main:
        a, b = F(item["in"]), F(item["out"])
        positions.append((cursor, a, b))
        cursor += b - a
        cuts.append(cursor)
    for i, item in enumerate(main[1:], 1):
        nominal, a, b = positions[i]
        _, _, previous_out = positions[i - 1]
        left_length = F(clips[main[i - 1]["clip"]]["duration"])
        delta = F((item.get("audio") or {}).get("shift", 0))
        lo = min(nominal, max(cuts[i - 1] + 1, nominal - a))
        hi = max(nominal, min(nominal + b - a - 1, nominal + left_length - previous_out))
        cuts[i] = min(hi, max(lo, nominal + delta))

    def available(i, at):
        clip = clips[main[i]["clip"]]
        if not clip["sync"]["ok"]:
            return (at, F(clip["duration"]) - at) if clip["has_audio"] else (0, 0)
        mic = mics[clip["sync"]["mic"]]
        offset = clip["sync"]["offset"]
        start, end = 0, F(clip["duration"])
        for p in clip.get("sync_points") or ():
            frame = F(p["start"])
            if frame > at:
                end = frame
                break
            start, offset = frame, p["offset"]
        m_at = at + F(offset)
        return min(at - start, m_at), min(end - at, F(mic["duration"]) - m_at)

    for i in range(1, len(main)):
        edit = main[i].get("audio") or {}
        cut = cuts[i]
        left_at = positions[i - 1][1] + cut - positions[i - 1][0]
        right_at = positions[i][1] + cut - positions[i][0]
        lb, la = available(i - 1, left_at)
        rb, ra = available(i, right_at)
        before = max(0, min(F(edit.get("before", 0)), lb, rb, (cut - cuts[i - 1]) // 2))
        after = max(0, min(F(edit.get("after", 0)), la, ra, (cuts[i + 1] - cut) // 2))
        if before or after:
            fades[i] = (cut - before, cut + after, "center" if before and after else "end" if before else "start")

    result, channels = [], set()
    for i, item in enumerate(main):
        clip = clips[item["clip"]]
        start, end = cuts[i], cuts[i + 1]
        incoming = fades[i]
        outgoing = fades[i + 1] if i + 1 < len(fades) else None
        if incoming:
            start = incoming[0]
        if outgoing:
            end = outgoing[1]
        nominal, a, _ = positions[i]
        shift = a - nominal
        sync = clip["sync"]
        source = _voice_source(mics[sync["mic"]] if sync["ok"] else clip, out_dir)
        if source.get("has_audio"):
            channels.add(source.get("channels") or 2)
            local = sync_sections(clip, (start + shift) / fps, (end + shift) / fps) if sync["ok"] else [
                ((start + shift) / fps, (end + shift) / fps, 0)]
            for j, (lo, hi, offset) in enumerate(local):
                lo, hi = F(lo), F(hi)
                delta = F(offset)
                left = max(lo, -delta)
                right = min(hi, F(source["duration"]) - delta)
                if right <= left:
                    continue
                t0, t1 = left - shift, right - shift
                result.append(
                    f'<clipitem id="clipitem-edit-a{group}-{i}-{j}"><name>{escape(source["name"])}</name><enabled>TRUE</enabled>'
                    f"<duration>{F(source['duration'])}</duration>{_rate(tb, ntsc)}"
                    f"<start>{-1 if incoming and t0 == start else t0}</start>"
                    f"<end>{-1 if outgoing and t1 == end else t1}</end>"
                    f"<in>{left + delta}</in><out>{right + delta}</out>{files.ref(source)}"
                    "<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>"
                    f"{_vol(item, 'voice', lambda t, d=delta: F(t) + d)}</clipitem>"
                )
        if outgoing:
            lo, hi, alignment = outgoing
            result.append(
                f"<transitionitem>{_rate(tb, ntsc)}<start>{lo}</start><end>{hi}</end><alignment>{alignment}</alignment>"
                "<effect><name>Cross Fade (+3dB)</name><effectid>KGAudioTransCrossFade3dB</effectid>"
                "<effectcategory>Audio Transitions</effectcategory><effecttype>transition</effecttype>"
                "<mediatype>audio</mediatype></effect></transitionitem>"
            )
    return result, channels


def export(path: str, analysis: dict, plan: dict, settings: dict, name: str = "Yaitserez") -> None:
    clips = analysis["clips"]
    mics = analysis["mics"]
    phrases = analysis["phrases"]
    first = next((c for c in clips if not c.get("audio_only")), clips[0])
    tb, ntsc, fps = rate_of(first.get("fps_num") or 25, first.get("fps_den") or 1)
    width, height = first["width"] or 1920, first["height"] or 1080
    files = _Files(tb, ntsc, fps)
    cam_audio = settings.get("camera_audio", "muted")  # "muted" | "on" | "off"

    def F(t: float) -> int:
        return int(round(t * fps))

    v_items, a_mic, a_cam = [], [], []
    ranges = list(_frame_ranges(plan["timeline"], clips, fps, float(settings.get("alt_gap", 3.0))))
    main = [it for it in ranges if it["kind"] == "main"]
    separate_audio = any(it.get("audio") for it in main[1:])
    out_dir = os.path.dirname(os.path.abspath(path))
    edit_tracks, edit_channels = (_edited_audio(main, clips, mics, files, tb, ntsc, fps, F, out_dir)
                                 if separate_audio else ([], set()))
    edited_clip_count = sum(row.startswith("<clipitem") for row in edit_tracks)
    screens = analysis.get("screens") or []
    dynamic_screens = any(s.get("sync_points") for s in screens)
    timeline = []
    for item in ranges:
        clip = clips[item["clip"]]
        for a, b, offset in sync_sections(clip, item["in"], item["out"]):
            if screens and clip["sync"].get("ok") and (dynamic_screens or clip.get("sync_points")):
                parts = screen_sections(analysis, clip, a, b, offset)
            else:
                parts = [(a, b, [[i, t + a - item["in"]] for i, t in item.get("scr") or []])]
            for start, end, scr in parts:
                at = item["_frame"] + F(start) - F(item["in"])
                timeline.append(({**item, "_frame": at, "in": start, "out": end, "scr": scr}, offset))
    scr_on = "TRUE" if settings.get("screen_enabled", False) else "FALSE"
    used = {s[0] for it, _ in timeline for s in it["scr"]}
    srcs = []
    for i, sc in enumerate(screens):
        if i in used:
            _ensure_streams(sc)
        srcs.append(_stream_sources(sc, out_dir) if i in used else [])
    # дорожки видео скринкастов (V2…) и их звука (A3…): номер дорожки → порядок в XML
    v_keys = sorted({sc.get("track", 0) for sc in screens})
    a_keys = sorted({(sc.get("track", 0), src.get("stream", 0)) for sc, ss in zip(screens, srcs) for src in ss})
    a_ch = {k: 2 for k in a_keys}
    for sc, ss in zip(screens, srcs):
        for src in ss:
            if src["channels"] == 1:
                a_ch[(sc.get("track", 0), src.get("stream", 0))] = 1
    # звук компьютера и другие потоки основного видео (не речь, не тишина) — свои дорожки после остальных
    from .pipeline import source_streams
    used_clips = {it["clip"] for it, _ in timeline if not clips[it["clip"]].get("audio_only")}
    x_keys = sorted({k for i in used_clips for k in source_streams(clips[i])})
    x_ch = {k: 2 for k in x_keys}
    for i in used_clips:
        chans = clips[i].get("audio_channels") or []
        for k in source_streams(clips[i]):
            if k < len(chans) and chans[k] == 1:
                x_ch[k] = 1
    x_tracks: dict[int, list[str]] = {k: [] for k in x_keys}
    v_tracks = {t: [] for t in v_keys}
    sa_tracks: dict[tuple, list[str]] = {k: [] for k in a_keys}
    markers = []
    pos = 0
    n = 0
    for item, offset in timeline:
        clip = clips[item["clip"]]
        src_in, src_out = F(item["in"]), F(item["out"])
        if src_out <= src_in:
            continue
        start = item["_frame"]
        end = start + (src_out - src_in)
        pos = end
        n += 1
        vid, mid, cid = f"clipitem-v{n}", f"clipitem-m{n}", f"clipitem-c{n}"
        sync = clip["sync"]
        has_mic = sync["ok"] and sync["mic"] is not None
        audio_only = bool(clip.get("audio_only"))   # проект без видео: только дорожка звука
        links = [] if audio_only else [(vid, "video", 1, len(v_items) + 1)]
        mic_xml = None
        audio_edited = separate_audio and item["kind"] == "main"
        if has_mic and not audio_edited:
            mic = _voice_source(mics[sync["mic"]], out_dir)
            # Round the offset once per sync section, as for J/L cuts.
            m_in = src_in + F(offset)
            m_out = m_in + (src_out - src_in)
            if m_in >= 0 and m_out <= F(mic["duration"]) + 1:
                links.append((mid, "audio", 1, edited_clip_count + len(a_mic) + 1))
                mic_xml = (mid, mic, m_in, m_out)
        cam_on = not audio_only and clip["has_audio"] and (
            (has_mic and cam_audio != "off") if audio_edited else (cam_audio != "off" or mic_xml is None))
        if cam_on:
            links.append((cid, "audio", 2, len(a_cam) + 1))
        x_srcs = [] if audio_only else [(k, _stream_wav(clip, k, out_dir)) for k in source_streams(clip)]
        for k, _src in x_srcs:
            links.append((f"clipitem-x{n}-{k}", "audio", 3 + len(a_keys) + x_keys.index(k), len(x_tracks[k]) + 1))

        def link_xml():
            return "".join(
                f"<link><linkclipref>{ref}</linkclipref><mediatype>{mt}</mediatype><trackindex>{ti}</trackindex>"
                f"<clipindex>{ci}</clipindex>{'<groupindex>1</groupindex>' if mt == 'audio' else ''}</link>"
                for ref, mt, ti, ci in links)

        # метки цветом из Яйцереза → цвета меток Premiere; запасные дубли — Mango, как раньше
        LABEL_NAMES = {1: "Rose", 2: "Mango", 3: "Yellow", 4: "Forest", 5: "Cerulean", 6: "Violet"}
        lab = LABEL_NAMES.get(item.get("lab")) or ("Mango" if item["kind"] == "alt" else None)
        label = lab is not None
        # название клипа: как у исходника или по фразе, которая в нём звучит
        cname = escape(clip["name"])
        if settings.get("xml_names") == "phrase" and item.get("phrases"):
            txt = " ".join(phrases[i]["text"] for i in item["phrases"] if 0 <= i < len(phrases)).strip()
            if txt:
                cname = escape(txt[:120])
        z = item.get("z") or None
        motion = ""
        if z and not audio_only:
            w_, h_ = clip.get("width") or width, clip.get("height") or height
            motion = ("<filter><effect><name>Basic Motion</name><effectid>basic</effectid><effectcategory>motion</effectcategory>"
                      "<effecttype>motion</effecttype><mediatype>video</mediatype>"
                      f"<parameter><parameterid>scale</parameterid><name>Scale</name><valuemin>0</valuemin><valuemax>1000</valuemax><value>{float(z.get('s', 100)):.2f}</value></parameter>"
                      f"<parameter><parameterid>center</parameterid><name>Center</name><value><horiz>{float(z.get('x', 0)) / w_:.5f}</horiz><vert>{float(z.get('y', 0)) / h_:.5f}</vert></value></parameter>"
                      "</effect></filter>")
        if not audio_only:
          v_items.append(
            f'<clipitem id="{vid}"><name>{cname}</name><enabled>TRUE</enabled>'
            f"<duration>{F(clip['duration'])}</duration>{_rate(tb, ntsc)}<start>{start}</start><end>{end}</end>"
            f"<in>{src_in}</in><out>{src_out}</out>{files.ref(clip)}"
            f"{motion}{f'<labels><label2>{lab}</label2></labels>' if label else ''}{link_xml()}</clipitem>")
        for scr in item.get("scr") or []:
            if scr[0] >= len(screens):
                continue
            # та же нарезка с дополнительной дорожки: тот же момент по времени микрофона
            sc = screens[scr[0]]
            s_in = s_in0 = src_in + F(scr[1] - item["in"])
            s_start, s_out = start, s_in + (src_out - src_in)
            if s_in < 0:  # запись экрана началась позже начала куска
                s_start, s_in = start - s_in, 0
            s_out = min(s_out, F(sc["duration"]))
            if s_out > s_in:
                t = sc.get("track", 0)
                s_end = s_start + (s_out - s_in)
                base = f"clipitem-s{n}-{scr[0]}"
                slinks = [(base, "video", 2 + v_keys.index(t), len(v_tracks[t]) + 1)]
                ss = srcs[scr[0]]
                n_str = len(ss)
                for src in ss:
                    k = src.get("stream", 0)
                    slinks.append((f"{base}-a{k + 1}", "audio", 3 + a_keys.index((t, k)), len(sa_tracks[(t, k)]) + 1))
                slink = "".join(
                    f"<link><linkclipref>{ref}</linkclipref><mediatype>{mt}</mediatype><trackindex>{ti}</trackindex>"
                    f"<clipindex>{ci}</clipindex>{'<groupindex>1</groupindex>' if mt == 'audio' else ''}</link>"
                    for ref, mt, ti, ci in slinks) if n_str else ""
                common = (f"<duration>{F(sc['duration'])}</duration>{_rate(tb, ntsc)}<start>{s_start}</start>"
                          f"<end>{s_end}</end><in>{s_in}</in><out>{s_out}</out>")
                v_tracks[t].append(
                    f'<clipitem id="{base}"><name>{escape(sc["name"])}</name><enabled>{scr_on}</enabled>'
                    f"{common}{files.ref(sc)}{slink}</clipitem>")
                for src in ss:
                    k = src.get("stream", 0)
                    sa_tracks[(t, k)].append(
                        f'<clipitem id="{base}-a{k + 1}"><name>{escape(src["name"])}</name><enabled>TRUE</enabled>'
                        f"{common}{files.ref(src)}"
                        f"<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>"
                        f"{_vol(item, f's{t}.{k}', lambda x, b=s_in0: b + F(x - item['in']))}{slink}</clipitem>")
        if mic_xml:
            _, mic, m_in, m_out = mic_xml
            a_mic.append(
                f'<clipitem id="{mid}"><name>{escape(mic["name"])}</name><enabled>TRUE</enabled>'
                f"<duration>{F(mic['duration'])}</duration>{_rate(tb, ntsc)}<start>{start}</start><end>{end}</end>"
                f"<in>{m_in}</in><out>{m_out}</out>{files.ref(mic)}"
                f"{f'<labels><label2>{lab}</label2></labels>' if label else ''}"
                f"<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>"
                f"{_vol(item, 'voice', lambda x: m_in + F(x - item['in']))}{link_xml()}</clipitem>")
        if cam_on:
            main_sound = mic_xml is None and not audio_edited   # микрофона нет — звук камеры и есть речь
            enabled = "TRUE" if (cam_audio == "on" or main_sound) else "FALSE"
            a_cam.append(
                f'<clipitem id="{cid}"><name>{cname}</name><enabled>{enabled}</enabled>'
                f"<duration>{F(clip['duration'])}</duration>{_rate(tb, ntsc)}<start>{start}</start><end>{end}</end>"
                f"<in>{src_in}</in><out>{src_out}</out>{files.ref(_voice_source(clip, out_dir))}"
                f"<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>"
                f"{_vol(item, 'voice' if main_sound else 'cam', lambda x: src_in + F(x - item['in']))}{link_xml()}</clipitem>")
        for k, src in x_srcs:
            x_tracks[k].append(
                f'<clipitem id="clipitem-x{n}-{k}"><name>{escape(src["name"])}</name><enabled>TRUE</enabled>'
                f"<duration>{F(clip['duration'])}</duration>{_rate(tb, ntsc)}<start>{start}</start><end>{end}</end>"
                f"<in>{src_in}</in><out>{src_out}</out>{files.ref(src)}"
                f"<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>"
                f"{_vol(item, f'x{k}', lambda x: src_in + F(x - item['in']))}{link_xml()}</clipitem>")
        if item["kind"] == "alt" and item.get("phrase") is not None:
            p = phrases[item["phrase"]]
            if not markers or markers[-1][2] != p["id"]:
                markers.append((start, L("Запасной дубль: ", "Alt take: ") + p["text"][:80], p["id"]))

    if plan.get("alt_start") is not None and markers:
        markers.insert(0, (markers[0][0], L("▼ ЗАПАСНЫЕ ДУБЛИ", "▼ ALTERNATE TAKES"), -1))

    total = pos
    marker_xml = "".join(
        f"<marker><name>{escape(m[1])}</name><comment></comment><in>{m[0]}</in><out>-1</out></marker>" for m in markers)
    vfmt = (f"<format><samplecharacteristics>{_rate(tb, ntsc)}<width>{width}</width><height>{height}</height>"
            f"<anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio>"
            f"<fielddominance>none</fielddominance></samplecharacteristics></format>")
    afmt = "<format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate></samplecharacteristics></format>"
    tracks_a = ""
    mic_ch = 1 if mics and all((m.get("channels") or 1) == 1 for m in mics) else 2
    if edit_channels - {1}:
        mic_ch = 2
    cam_ch = 1 if clips and all((c.get("channels") or 2) == 1 for c in clips) else 2
    tracks_a += _track(edit_tracks + a_mic, mic_ch) + _track(a_cam, cam_ch)
    for k in a_keys:
        tracks_a += _track(sa_tracks[k], a_ch[k])
    for k in x_keys:
        tracks_a += _track(x_tracks[k], x_ch[k])
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">'
        f'<sequence id="sequence-1"><name>{escape(name)}</name><duration>{total}</duration>{_rate(tb, ntsc)}'
        f"{_tc(tb, ntsc)}<media><video>{vfmt}<track><enabled>TRUE</enabled><locked>FALSE</locked>{''.join(v_items)}</track>"
        + "".join(f"<track><enabled>TRUE</enabled><locked>FALSE</locked>{''.join(v_tracks[t])}</track>"
                  for t in sorted(v_tracks))
        + "</video>"
        f"<audio><numOutputChannels>2</numOutputChannels>{afmt}{tracks_a}</audio></media>{marker_xml}</sequence></xmeml>\n"
    )
    with open(path, "w", encoding="utf-8") as f:
        f.write(xml)
