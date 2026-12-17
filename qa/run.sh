#!/bin/bash
# 商品管理模块自动化审计：渲染检查 / 全量按钮弹窗点击 / 端到端闭环 / 模板回归
# 用法：bash qa/run.sh [audit|flow|regress|all]   （需要本机安装 Google Chrome）
set -u
DIR="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$DIR/.." && pwd)"
WORK="${TMPDIR:-/tmp}/tengo-qa"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
run_one(){
  local name="$1" js="$2" profile="$WORK/profile-$1"
  rm -rf "$profile"; mkdir -p "$WORK"
  cp "$SRC"/*.js "$SRC"/*.css "$SRC"/index.html "$WORK"/
  python3 - "$WORK/index.html" "$WORK/$name.html" "$js" <<'PY'
import sys
h=open(sys.argv[1]).read();a=open(sys.argv[3]).read()
open(sys.argv[2],'w').write(h.replace('</body>',a+'</body>'))
PY
  "$CHROME" --headless --disable-gpu --no-first-run --user-data-dir="$profile" --window-size=1440,900 --virtual-time-budget=20000 --dump-dom "file://$WORK/$name.html" 2>/dev/null \
   | python3 -c "import sys,re,html;t=sys.stdin.read();m=re.search(r'<body>(.*?)</body>',t,re.S);print(html.unescape(m.group(1))[:6000] if m else 'NO BODY')"
}
case "${1:-all}" in
  audit) run_one audit "$DIR/audit-buttons.js";;
  flow) run_one flow "$DIR/flow-closed-loop.js";;
  regress) run_one regress "$DIR/regress-templates.js";;
  all) echo "== audit =="; run_one audit "$DIR/audit-buttons.js"; echo "== flow =="; run_one flow "$DIR/flow-closed-loop.js"; echo "== regress =="; run_one regress "$DIR/regress-templates.js";;
esac
