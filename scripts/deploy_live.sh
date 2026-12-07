#!/usr/bin/env bash
# Живая версия сайта на GitHub Pages (ветка gh-pages): сборка VITE_LIVE=1 — без данных и медиа, всё с сервера по личной ссылке.
# api.json (адрес сервера, его пишет bot/web_tunnel.py) не трогаем. Запуск: bash app/scripts/deploy_live.sh "что поменялось"
set -euo pipefail
APP="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$HOME/.local/state/outline-web/pages-repo"
REPO="git@github.com:ayko-404/outline-content-factory.git"
export GIT_SSH_COMMAND="ssh -i $HOME/.ssh/outline_factory_repo -o IdentitiesOnly=yes"
MSG="${1:-Сборка}"

cd "$APP"
rm -rf dist-live
VITE_LIVE=1 npx vite build --base=/outline-content-factory/ --outDir dist-live >/dev/null
grep -q noindex dist-live/index.html || { echo "нет noindex"; exit 1; }
if grep -rqs "Клиенты с Яндекс" dist-live/assets; then echo "в сборку попал снимок данных"; exit 1; fi

mkdir -p "$WORK"
cd "$WORK"
[ -d .git ] || { git init -q; git remote add origin "$REPO"; }
git fetch -q --depth 1 origin gh-pages
git checkout -q -B gh-pages FETCH_HEAD
find . -mindepth 1 -maxdepth 1 ! -name .git ! -name api.json -exec rm -rf {} +
cp -r "$APP/dist-live/." .
cp index.html 404.html
touch .nojekyll
git add -A
git -c user.name=ayko-404 -c user.email=ayko-404@users.noreply.github.com commit -q -m "$MSG" || { echo "без изменений"; exit 0; }
git push -q origin HEAD:gh-pages
git log --oneline -1
rm -rf "$APP/dist-live"
