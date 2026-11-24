#!/bin/sh
# 打 B 站 Toy 上传包：index.html 要在压缩包根目录；只带运行要用的文件。
set -e
cd "$(dirname "$0")"
mkdir -p dist
rm -f dist/单词快跑-toy.zip
zip -q -r -X dist/单词快跑-toy.zip index.html style.css js third-party -x '*.DS_Store'
ls -lh dist/单词快跑-toy.zip
unzip -l dist/单词快跑-toy.zip | tail -1
