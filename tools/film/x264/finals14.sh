# finals14.sh <name> : one clip or the posters. Clips are made by x264 (WebAssembly), one process each.
F="${WORK:?set WORK to your working folder}/film"; source $F/env.sh; O=$F/enc14; mkdir -p $O
clip() { node "$F/ffx.mjs" "$F/final14" "$O" "[{\"name\":\"$1\",\"show\":1,\"frames\":[[\"$2\",0,$3]],\"args\":[[\"-hide_banner\",\"-framerate\",\"24\",\"-i\",\"in-%04d.webp\",\"-vf\",\"${6}scale=out_color_matrix=bt709:out_range=tv,format=yuv420p\",\"-c:v\",\"libx264\",\"-preset\",\"slow\",\"-crf\",\"$4\",\"-maxrate\",\"$5\",\"-bufsize\",\"12M\",\"-x264-params\",\"aq-mode=3\",\"-color_primaries\",\"bt709\",\"-color_trc\",\"bt709\",\"-colorspace\",\"bt709\",\"-color_range\",\"tv\",\"-threads\",\"4\",\"-movflags\",\"+faststart\",\"-y\",\"$1\"]],\"out\":[\"$1\"]}]" | grep -aE "^$1|kb/s|rror|missing"; }
case $1 in
 idea) clip idea.mp4 wide-idea 82 20 8M;; rise) clip rise.mp4 wide-rise 62 20 9M;; city) clip city.mp4 wide-loop 192 18 10M;;
 idea-tall) clip idea-tall.mp4 tall-idea 82 20 6M;; rise-tall) clip rise-tall.mp4 tall-rise 62 21 7M;; city-tall) clip city-tall.mp4 tall-loop 192 20 7M;;
 dawn) clip dawn.mp4 dawn-dawn 144 20 8M;; day) clip day.mp4 dawn-day 192 21 8M;;
 dawn-tall) clip dawn-tall.mp4 dawn-dawn 144 21 6M "crop=1080:1080,";; day-tall) clip day-tall.mp4 dawn-day 192 22 6M "crop=1080:1080,";;
 posters) node "$SITE/tools/film/posters.mjs" $F/final14 $O '[{"name":"idea","frame":"wide-idea-0000","w":1600,"h":900},{"name":"city","frame":"wide-loop-0000","w":1920,"h":1080},{"name":"dawn","frame":"dawn-dawn-0000","w":1600,"h":900},{"name":"day","frame":"dawn-day-0000","w":1920,"h":1080},{"name":"dawn-tall","frame":"dawn-dawn-0000","w":1080,"h":1080},{"name":"day-tall","frame":"dawn-day-0000","w":1080,"h":1080},{"name":"idea-tall","frame":"tall-idea-0000","w":810,"h":1440},{"name":"city-tall","frame":"tall-loop-0000","w":1080,"h":1920}]';;
esac
