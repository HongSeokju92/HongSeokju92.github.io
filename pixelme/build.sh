#!/bin/sh
# js/ 원본을 한 파일로 묶기 (npx esbuild 필요)
cd "$(dirname "$0")"
npx esbuild js/app.js --bundle --format=iife --outfile=js/pixelme.bundle.js
