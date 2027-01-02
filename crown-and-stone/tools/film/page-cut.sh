#!/bin/sh
# Ролик для страницы на Яндекс Играх: sh tools/film/page-cut.sh <папка с кадрами page.cjs> <ru|en> <имя файла>
# Начало из заставки (замок, 3 секунды), дальше игра: город, битва, море, ночь. Настоящей игры больше 80% длины.
set -e; D=$1; L=$2; cd "$(dirname "$0")/../.."
g() { echo "-framerate 24 -i $D/$1-$L-%03d.jpg"; }
ffmpeg -v error -y -t 3.5 -i public/assets/intro.mp4 $(g city) $(g battle) $(g sea) $(g night) -filter_complex "[0]fps=24,format=yuv420p,settb=1/24,setsar=1[i];[1]format=yuv420p,settb=1/24,setsar=1[a];[2]format=yuv420p,settb=1/24,setsar=1[b];[3]format=yuv420p,settb=1/24,setsar=1[c];[4]format=yuv420p,settb=1/24,setsar=1[d];[i][a]xfade=duration=0.5:offset=3[1a];[1a][b]xfade=duration=0.4:offset=7.85[2a];[2a][c]xfade=duration=0.4:offset=12.7[3a];[3a][d]xfade=duration=0.4:offset=17.55,format=yuv420p[v]" -map "[v]" -an -c:v libx264 -preset slow -crf 18 -movflags +faststart "$3"
