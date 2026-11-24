#!/bin/sh
# 打 B 站 Toy 上传包：index.html 要在压缩包根目录；只带运行要用的文件。
# 包名带版本：在打了标签的提交上是 toy-v1 这样，否则是「最近的标签-几个提交-提交号」。
set -e
cd "$(dirname "$0")"
V=$(git describe --tags --match 'toy-v*' --dirty 2>/dev/null || echo toy-dev)
mkdir -p dist
OUT="dist/单词快跑-$V.zip"
rm -f "$OUT"
zip -q -r -X "$OUT" index.html style.css js third-party -x '*.DS_Store'
ls -lh "$OUT"
unzip -l "$OUT" | tail -1
