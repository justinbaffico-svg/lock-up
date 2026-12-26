#!/bin/sh
# Rebuild and validate before each file is moved into the shared assets folder.
set -eu
cd "$(dirname "$0")/.."
mkdir -p art/work/revised assets/probe
blender=/Applications/Blender.app/Contents/MacOS/Blender
render() {
 entry=$1
 shift
 "$blender" -b --factory-startup --python-exit-code 1 -P "art/$entry.py" -- "$@"
}
python3 art/fetch.py
python3 art/materials2.py
ffmpeg -loglevel error -y -i art/tenant/peg.png -vf scale=682:1024 -q:v 2 art/work/Peg.jpg
render detail proxy
python3 art/check.py art/work/projection.glb
render hardware
cp art/work/projection.glb art/work/ready.glb
mv art/work/ready.glb assets/house.glb
sh art/tenant/encode.sh
render lawn
render probes revised
python3 art/verify.py publish
python3 art/sheet.py all
