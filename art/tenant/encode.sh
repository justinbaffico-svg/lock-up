#!/bin/sh
set -eu
cd "$(dirname "$0")"
# Centre each alpha silhouette with a few pixels of horizontal margin.
encode() {
 name=$1;shift
 cwebp -quiet -q 87 -alpha_q 91 -m 6 "$@" -resize 0 1200 "$name.png" -o "../../assets/tenant_$name.webp"
}
encode stand -crop 180 4 636 1526
encode curtain -crop 218 4 580 1532
cwebp -quiet -q 87 -alpha_q 91 -m 6 -crop 236 12 534 1518 -resize 0 1200 muted.png -o ../../assets/tenant_coat.webp
encode chair -crop 40 8 946 1516
encode close
encode far -crop 274 4 476 1532
cwebp -quiet -q 89 -alpha_q 94 -m 6 -resize 0 1400 face.png -o ../../assets/tenant_face.webp
cwebp -quiet -q 88 -alpha_q 94 -m 6 -resize 0 1400 palm.png -o ../../assets/palm.webp
cwebp -quiet -q 87 -alpha_q 94 -m 6 -crop 78 8 852 1520 -resize 0 1200 emptychair.png -o ../../assets/chair.webp
cwebp -quiet -q 85 -m 6 -resize 1600 800 photos.png -o ../../assets/photos.webp
cwebp -quiet -q 86 -alpha_q 90 -m 6 -crop 254 4 478 1518 -resize 0 1200 footprints.png -o ../../assets/footprints.webp
