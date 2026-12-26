#!/bin/sh
# Build the runtime textures from the original artwork.
set -eu
cd "$(dirname "$0")"
for n in garden garden-dawn; do
 cwebp -quiet -q 80 -resize 2400 1000 "$n.png" -o "../assets/$n.webp"
done
cwebp -quiet -q 84 -resize 2000 1125 title-wide.png -o ../assets/title-wide.webp
cwebp -quiet -q 84 -resize 1600 2000 title.png -o ../assets/title.webp
for n in man_point man_near man_hand; do
 q=85
 if [ "$n" = man_point ]; then q=84; fi
 cwebp -quiet -q "$q" "$n.png" -o "../assets/$n.webp"
done
