#!/bin/sh
# Монтаж ролика из кадров film.cjs: sh tools/film/cut.sh <папка с кадрами> <имя файла> <имя заставки> <качество crf>
# Порядок: замок, марш, битва, река. Последний кадр переходит в первый, поэтому повтор не заметен.
set -e; D=$1; OUT=$2; HERO=$3; Q=${4:-29}; F=0.75; cd "$(dirname "$0")/../.."
shot() { echo "-framerate 24 -i $D/$1/%04d.jpg"; }
ffmpeg -v error -y $(shot castle) $(shot march) $(shot battle) $(shot river) -framerate 24 -t 0.75 -i $D/castle/%04d.jpg -filter_complex "[0][1]xfade=duration=$F:offset=5.25[a];[a][2]xfade=duration=$F:offset=10.5[b];[b][3]xfade=duration=$F:offset=17.25[c];[c][4]xfade=duration=0.7:offset=23[d];[d]trim=start=$F,setpts=PTS-STARTPTS,eq=contrast=1.07:saturation=1.05,format=yuv420p[v]" -map "[v]" -an -c:v libx264 -preset slow -crf $Q -profile:v high -g 96 -movflags +faststart public/assets/$OUT.mp4
ffmpeg -v error -y -i public/assets/$OUT.mp4 -frames:v 1 -q:v 3 public/assets/$HERO.jpg; ls -l public/assets/$OUT.mp4 public/assets/$HERO.jpg
