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


# С 08.12 формат размечает разведка из двух закрытых списков (bot/scout.py SHOTS, MOVES); FMT выше — для старых карточек без разметки.
# «Снимем сами» — то, что делаем без актёров и съёмок: двойник Ивана, запись экрана, карусель, текст
DIY = {"Говорящая голова", "Голова + экран", "Запись экрана", "Карусель", "Текстовый пост"}


# Подборка по пометке в watch.json: «реф Ивана», «эталон Никиты», «конкурент», «наш аккаунт»
# Подборка аккаунта разведки — по началу подписи: «реф Ивана: …», «реф Никиты: …» («эталон Никиты»), «конкурент: …», «наш аккаунт …».
# Сайт меняет подборку, переписывая это начало (bot/web.py, watch_group); бот и разведка читают подпись как раньше.
# Без такого начала — по словам в подписи (старые записи)
PREFIX = {"ivan": "реф Ивана", "nikita": "реф Никиты", "competitor": "конкурент"}
GROUP_KEY = {"Рефы Ивана": "ivan", "Рефы Никиты": "nikita", "Конкуренты": "competitor"}
CANON = {"реф ивана": "реф Ивана", "реф никиты": "реф Никиты", "эталон никиты": "эталон Никиты", "конкурент": "конкурент", "наш аккаунт": "наш аккаунт"}
PFX = re.compile(r"^\s*(реф ивана|реф никиты|эталон никиты|конкурент|наш аккаунт)(?![а-яё])\s*[:·—–-]?\s*", re.I)


def split_note(note):
    """Подпись → (начало-подборка в каноническом виде или '', описание)."""
    m = PFX.match(note or "")
    return (CANON[m.group(1).lower()], note[m.end():].strip()) if m else ("", (note or "").strip())


def join_note(word, desc):
    return f"{word}: {desc}" if desc else word


def group(note):
    word, _ = split_note(note)
    if word:
        return {"реф Ивана": "Рефы Ивана", "реф Никиты": "Рефы Никиты", "эталон Никиты": "Рефы Никиты",
                "конкурент": "Конкуренты", "наш аккаунт": "Наш аккаунт"}[word]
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


def post_slides(i) -> list[Path]:
    """Слайды карусели: файлы из плана, иначе png/NN.png из единственной папки our-documents/carousels/<№>-*/."""
    files = [ROOT / f for f in (i.get("files") or []) if (ROOT / f).exists()]
    if files:
        return files
    m = re.search(r"№\s*(\d+)", i.get("title") or "")
    dirs = sorted((ROOT / "our-documents" / "carousels").glob(f"{int(m.group(1)):02d}-*/png")) if m else []
    return sorted(dirs[0].glob("[0-9][0-9].png")) if len(dirs) == 1 else []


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
        # карусель — слайды из плана; нет в плане — из папки по номеру «№N» (только если папка одна: у №3 их две)
        # (у вышедшей №10 страница была пустой, Никита 08.12)
        if i.get("type") == "post":
            it["files"] = [image(p, f"{i['id']}-slide-{p.stem}-{int(p.stat().st_mtime)}.jpg", width=720) for p in post_slides(i)]
        it["thoughts"] = [{"at": t.get("at"), "who": t.get("who") or "", "text": t.get("text") or "", "voice": bool(t.get("voice"))}
                          for t in i.get("thoughts") or [] if (t.get("text") or "").strip()]   # мысли к теме — видно на странице ролика
        it["drive"] = i.get("drive_url") or None   # исходники для публикации — оригинал, не сжатая копия сайта
        it["instagram"] = i.get("instagram") or None
        it["stats"] = i.get("stats") or None
        if i.get("type") == "reel":
            if i.get("stage") != "published":
                # 1080 px — как выйдет в Instagram: по 540 px качество не оценить (Иван 08.12: «качество ужасное… это 480р»)
                it["files"] = [video(ROOT / f, f"{Path(f).stem}-{int((ROOT / f).stat().st_mtime)}-hd.mp4", width=1080, crf=24)
                               for f in (i.get("files") or []) if (ROOT / f).exists()]
            if i.get("cover") and (ROOT / i["cover"]).exists():
                it["cover"] = image(ROOT / i["cover"], f"{i['id']}-{Path(i['cover']).stem}-{int((ROOT / i['cover']).stat().st_mtime)}-720.jpg", width=720)
                # Кто одобрил обложку — по журналу; «утверждена» без имени Иван прочитал как своё одобрение (08.12)
                log = " ".join(str(x) for x in i.get("log") or [])
                it["coverBy"] = "Иван" if "обложка ок Ивана" in log else "Никита" if "обложка ок Никиты" in log else None
                # Варианты, которые ушли Ивану вдобавок («Ивану ещё вариант обложки … (cover_X.jpg)»)
                alts = []
                for fn in re.findall(r"Ивану ещё вариант обложки[^(]*\((cover_[\w-]+\.jpg)\)", log):
                    f = (ROOT / i["cover"]).parent / fn
                    if f.exists() and fn not in [a[0] for a in alts]:
                        alts.append((fn, image(f, f"{i['id']}-{f.stem}-{int(f.stat().st_mtime)}-720.jpg", width=720)))
                it["coverAlt"] = [a[1] for a in alts]
        out_items.append(it)

    by_id = {x["id"]: x for x in out_items}
    # черновики i8 (две версии хука) и обложка i7 — настоящие файлы проекта
    if "i8" in by_id:
        by_id["i8"]["files"] = [video(ROOT / "our-documents" / "reels" / f"i8-hook{n}-draft2.mp4", f"i8-hook{n}-hd.mp4", width=1080, crf=24) for n in (1, 2)]
        by_id["i8"]["poster"] = frame(ROOT / "our-documents" / "reels" / "i8-hook1-draft2.mp4", "i8-poster.jpg", at=0.5, width=540)

    out_cards = []
    for c in cards:
        code = c["key"].split(":", 1)[1].replace("/", "_")
        src = vids / f"{c['platform']}_{code}.mp4"
        card = {k: c.get(k) for k in ("key", "account", "platform", "x", "views", "likes", "comments", "date", "url", "status", "metric", "followers")}
        card["caption"] = (c.get("caption") or "")[:600]
        card["transcript"] = (c.get("transcript") or "")[:1500]
        card["analysis"] = c.get("analysis") or {}
        a = card["analysis"]
        card["fmt"] = (a.get("shot") or "") if "shot" in a else fmt_short(a.get("format"))
        card["move"] = a.get("move") or ""
        card["diy"] = card["fmt"] in DIY
        card["group"] = group(notes.get(c["account"]) or c.get("note"))
        card["created"] = (c.get("created") or "")[:10] or None
        # обложка — кадр ролика; нет ролика (фото, карусель, не скачалось) — картинка поста, её сохраняет разведка (scout.py save_thumb)
        # картинки поста нет вовсе (текст, видео, которое Telegram в вебе не показывает) — аватар автора: avatar=True, сайт рисует обложку из него
        pic = ROOT / "bot" / "data" / "scout" / "thumb" / f"{c['platform']}_{code}.jpg"
        ava = pic.with_name(f"{c['platform']}_{code}.avatar.jpg")
        card["thumb"] = (frame(src, f"feed-{code}.jpg") if src.exists() else image(pic, f"feed-{code}-pic.jpg", width=360) if pic.exists()
                         else image(ava, f"feed-{code}-ava.jpg", width=320) if ava.exists() else None)
        card["avatar"] = not src.exists() and not pic.exists() and ava.exists()
        # ролик смотрится прямо на сайте (Никита 08.12: «не переходя в инсту»); сжимается при первом просмотре
        card["video"] = video(src, f"feed-{code}-720.mp4", width=720, crf=24) if src.exists() else None   # 480 — «качество ужасное» (Иван 08.12)
        # карусель — все слайды, их сохраняет разведка (scout.py save_media)
        card["slides"] = [image(p, f"feed-{code}-{p.stem[-2:]}.jpg", width=720)
                          for p in sorted(pic.parent.glob(f"{c['platform']}_{code}-[0-9][0-9].jpg"))] if not src.exists() else []
        card["in_plan"] = next((x["id"] for x in out_items if x.get("scout") == c["key"]), None)
        # кто отправил в идеи: разведка сама (своих идей мало) или человек кнопкой (в журнале карточки «Имя · take»)
        took = next((l.split(" · ")[1] for l in reversed(c.get("log") or []) if l.endswith("· take") and l.count(" · ") >= 2), None)
        card["by"] = "Разведка" if c.get("status") == "auto_idea" else {"Ivan": "Иван"}.get(took, took)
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
    def own_slide(i, code):
        """Картинка нашего поста в «Мониторе», когда ролика нет: карусель — первый слайд, рилс — утверждённая обложка."""
        sl = post_slides(i) if i.get("type") == "post" else []
        if sl:
            return image(sl[0], f"own-{code}-s1.jpg", width=360)
        cov = ROOT / i["cover"] if i.get("cover") else None
        return image(cov, f"own-{code}-cover-{int(cov.stat().st_mtime)}.jpg", width=360) if cov and cov.exists() else None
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
            "thumb": frame(src, f"own-{code}.jpg") if src.exists() else own_slide(it, code)})
    own_posts.sort(key=lambda x: x["date"] or "", reverse=True)
    for p in own_posts:
        if p["id"] in by_id and p["likes"] is not None:
            by_id[p["id"]]["stats"] = {"likes": p["likes"], "comments": p["comments"], "views": p["views"], "at": p["seen"]}
    daily_p = ROOT / "bot" / "data" / "scout" / "own_daily.json"
    daily = json.loads(daily_p.read_text()).get(OWN_IG, {}) if daily_p.exists() else {}

    snap = {"generated": datetime.now(ZoneInfo("Europe/Moscow")).strftime("%Y-%m-%d %H:%M"), "items": out_items, "cards": out_cards,
            "scout": {"posts": posts, "sources": sources, "last_day": last_day, "new_last_day": seen.count(last_day) if last_day else 0,
                      "watch": [{"plat": plat, "acc": a, "note": n, "desc": split_note(n)[1], "group": group(n)} for plat in ("instagram", "telegram")
                                for a, n in watch.get(plat, {}).items()]},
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
