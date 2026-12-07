#!/usr/bin/env python3
"""Снимок данных бота для вайрфреймов веб-сервиса (07.12.2026).

python3 -I app/scripts/snapshot.py   — из корня проекта outline-content-factory

Читает our-documents/plan.json, bot/data/scout/cards.json, history.json, watch.json, own_daily.json (только чтение),
пишет app/src/data/snapshot.json и сжатые медиа в app/public/media/ (ffmpeg).
Бот и его данные не меняет. Только stdlib.
"""
import json
import re
import subprocess
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "app"
MEDIA = APP / "public" / "media"
OUT = APP / "src" / "data" / "snapshot.json"
HIDDEN = {"rejected", "archived"}
RUBRICS = {"biz": "Бизнес и клиенты", "card": "Карточка и поиск", "reviews": "Отзывы и репутация", "cases": "Кейсы",
           "razbor": "Разборы", "ivan": "Иван и бизнес", "offer": "Outline и бесплатное"}
OWN_IG = "outline_geomarketing"
OWN = {OWN_IG}
TS = re.compile(r"^(\d{4}-\d\d-\d\d \d\d:\d\d)")


def ff(*args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], check=True)


def video(src: Path, name: str, width=540, crf=32):
    dst = MEDIA / name
    if not dst.exists():
        ff("-i", str(src), "-vf", f"scale={width}:-2", "-c:v", "libx264", "-crf", str(crf), "-preset", "veryfast",
           "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", str(dst))
    return f"media/{name}"


def frame(src: Path, name: str, at=1.0, width=360):
    dst = MEDIA / name
    if not dst.exists():
        ff("-ss", str(at), "-i", str(src), "-frames:v", "1", "-vf", f"scale={width}:-2", "-q:v", "4", str(dst))
    return f"media/{name}"


def image(src: Path, name: str, width=540):
    dst = MEDIA / name
    if not dst.exists():
        ff("-i", str(src), "-vf", f"scale={width}:-2", "-q:v", "4", str(dst))
    return f"media/{name}"


# Короткий формат из длинного описания модели — для фильтра и плашки «Лучший формат» (порядок важен)
FMT = [("говорящая голова", "Говорящая голова"), ("анимац", "Анимация"), ("скетч", "Скетч"), ("скринкаст", "Скринкаст"),
       ("реакция", "Реакция"), ("кейс", "Кейс"), ("без речи", "Без речи"), ("анонс", "Анонс эфира"),
       ("пересказ", "Пересказ"), ("пост", "Текстовый пост"), ("список", "Текстовый пост")]


def fmt_short(f):
    f = (f or "").lower()
    return next((v for k, v in FMT if k in f), "Другое" if f else "")


# Подборка по пометке в watch.json: «реф Ивана», «эталон Никиты», «конкурент», «наш аккаунт»
def group(note):
    n = (note or "").lower()
    if "наш" in n:
        return "Наш аккаунт"
    if "конкурент" in n:
        return "Конкуренты"
    if "никит" in n:
        return "Рефы Никиты"
    return "Рефы Ивана"


def last_ts(log):
    for line in reversed(log or []):
        m = TS.match(line)
        if m:
            return m.group(1)
    return None


class FileMedia:
    """Медиа для статичного снимка: сразу сжимает в app/public/media/."""
    video, frame, image = staticmethod(video), staticmethod(frame), staticmethod(image)


def build(media=FileMedia):
    """Снимок данных бота. media — откуда брать ссылки на ролики и кадры: снимок (FileMedia) или сервер (bot/web.py, лениво)."""
    video, frame, image = media.video, media.frame, media.image
    plan = json.loads((ROOT / "our-documents" / "plan.json").read_text())
    items = plan if isinstance(plan, list) else plan["items"]
    cards = json.loads((ROOT / "bot" / "data" / "scout" / "cards.json").read_text())["cards"]
    vids = ROOT / "bot" / "data" / "scout" / "video"
    watch = json.loads((ROOT / "bot" / "data" / "scout" / "watch.json").read_text())
    notes = {**watch.get("instagram", {}), **watch.get("telegram", {})}

    out_items = []
    for i in items:
        if i.get("stage") in HIDDEN:
            continue
        sc = (i.get("scripts") or [{}])[-1]
        it = {k: i.get(k) for k in ("id", "title", "stage", "date", "type", "codeword", "caption", "hooks", "ab", "scout", "source", "text")}
        it["rubric"] = RUBRICS.get(i.get("rubric"), "")
        it["fmt"] = i.get("fmt") or ""
        it["script"] = {"v": sc.get("v"), "text": sc.get("text") or "", "engine": sc.get("engine"), "note": sc.get("note") or ""} if sc else None
        it["log"] = (i.get("log") or [])[-8:]
        it["since"] = last_ts(i.get("log"))
        it["files"], it["cover"] = [], None
        # черновики ролика, который ещё не вышел, и готовая обложка — настоящие файлы из плана
        # (без этого плеер пустой: «тут не грузится», Иван 07.12)
        if i.get("type") == "reel":
            if i.get("stage") != "published":
                it["files"] = [video(ROOT / f, Path(f).name) for f in (i.get("files") or []) if (ROOT / f).exists()]
            if i.get("cover") and (ROOT / i["cover"]).exists():
                it["cover"] = image(ROOT / i["cover"], f"{i['id']}-{Path(i['cover']).stem}-{int((ROOT / i['cover']).stat().st_mtime)}.jpg")
        out_items.append(it)

    by_id = {x["id"]: x for x in out_items}
    # черновики i8 (две версии хука) и обложка i7 — настоящие файлы проекта
    if "i8" in by_id:
        by_id["i8"]["files"] = [video(ROOT / "our-documents" / "reels" / f"i8-hook{n}-draft2.mp4", f"i8-hook{n}.mp4") for n in (1, 2)]
        by_id["i8"]["poster"] = frame(ROOT / "our-documents" / "reels" / "i8-hook1-draft2.mp4", "i8-poster.jpg", at=0.5, width=540)

    out_cards = []
    for c in cards:
        code = c["key"].split(":", 1)[1].replace("/", "_")
        src = vids / f"{c['platform']}_{code}.mp4"
        card = {k: c.get(k) for k in ("key", "account", "platform", "x", "views", "likes", "comments", "date", "url", "status", "metric", "followers")}
        card["caption"] = (c.get("caption") or "")[:600]
        card["transcript"] = (c.get("transcript") or "")[:1500]
        card["analysis"] = c.get("analysis") or {}
        card["fmt"] = fmt_short(card["analysis"].get("format"))
        card["group"] = group(notes.get(c["account"]) or c.get("note"))
        card["created"] = (c.get("created") or "")[:10] or None
        card["thumb"] = frame(src, f"feed-{code}.jpg") if src.exists() else None
        card["video"] = video(src, f"feed-{code}.mp4", width=360, crf=34) if src.exists() and c["key"] == "instagram:DgSmWTzOyIl" else None
        card["in_plan"] = next((x["id"] for x in out_items if x.get("scout") == c["key"]), None)
        out_cards.append(card)

    hist = json.loads((ROOT / "bot" / "data" / "scout" / "history.json").read_text())
    posts = sum(len(a.get("posts", [])) for plat in hist.values() if isinstance(plat, dict) for a in plat.values() if isinstance(a, dict))
    sources = sum(len(plat) for plat in hist.values() if isinstance(plat, dict))
    # «Новых роликов сегодня» — посты, которые разведка впервые увидела в последний сбор (кроме нашего аккаунта)
    seen = [m.get("first_seen", "")[:10] for plat in ("instagram", "telegram") for a, v in hist.get(plat, {}).items()
            if a not in OWN for m in v.get("posts", {}).values()]
    last_day = max(seen) if seen else None

    # Монитор: наш аккаунт — цифры из разведки (публичные), по дням — bot/data/scout/own_daily.json
    acc = hist.get("instagram", {}).get(OWN_IG, {})
    by_code = {}
    for i in items:
        m = re.search(r"/p/([^/]+)/", i.get("instagram") or "")
        if m:
            by_code[m.group(1)] = i
    own_posts = []
    for code, m in acc.get("posts", {}).items():
        it = by_code.get(code) or {}
        src = vids / f"instagram_{code}.mp4"
        own_posts.append({
            "code": code, "url": f"https://www.instagram.com/p/{code}/",
            "date": datetime.fromtimestamp(m["ts"], ZoneInfo("Europe/Moscow")).strftime("%Y-%m-%d") if m.get("ts") else None,
            "type": "reel" if m.get("video") else "post", "likes": m.get("likes"), "comments": m.get("comments"), "views": m.get("views"),
            "seen": (m.get("last_seen") or "")[:10], "id": it.get("id"), "title": it.get("title") or (m.get("caption") or "").split("\n")[0][:90],
            "rubric": RUBRICS.get(it.get("rubric"), ""),
            "thumb": frame(src, f"own-{code}.jpg") if src.exists() else None})
    own_posts.sort(key=lambda x: x["date"] or "", reverse=True)
    daily_p = ROOT / "bot" / "data" / "scout" / "own_daily.json"
    daily = json.loads(daily_p.read_text()).get(OWN_IG, {}) if daily_p.exists() else {}

    snap = {"generated": datetime.now(ZoneInfo("Europe/Moscow")).strftime("%Y-%m-%d %H:%M"), "items": out_items, "cards": out_cards,
            "scout": {"posts": posts, "sources": sources, "last_day": last_day, "new_last_day": seen.count(last_day) if last_day else 0},
            "own": {"account": OWN_IG, "followers": acc.get("followers"), "checked": (acc.get("checked") or "")[:10],
                    "posts": own_posts, "daily": daily}}
    return snap


def main():
    MEDIA.mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    snap = build()
    out_items, out_cards = snap["items"], snap["cards"]
    OUT.write_text(json.dumps(snap, ensure_ascii=False, indent=1))
    print(f"ok: {len(out_items)} публикаций, {len(out_cards)} роликов ленты → {OUT}")


if __name__ == "__main__":
    main()
