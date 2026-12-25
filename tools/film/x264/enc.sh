# enc.sh <name> : one clip through finals14.sh; a run that hangs is ended after 170 s and tried again
S="${WORK:?set WORK to your working folder}"; export SITE="$(cd "$(dirname "$0")/../../.." && pwd)"
for i in 1 2 3; do rm -f "$S/film/enc14/$1.mp4.part"; timeout -k 5 170 bash "$S/film/finals14.sh" $1 2>&1 | tail -3; [ -f "$S/film/enc14/$1.mp4" ] && { cp "$S/film/enc14/$1.mp4" "$SITE/.out-dev/assets/film/"; echo "$1 ok on try $i"; exit 0; }; echo "$1 try $i failed"; done; exit 1
