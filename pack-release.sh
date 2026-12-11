#!/usr/bin/env bash
# 打包 uTools 插件到 release/。
# 前端用完整 node_modules 构建。发行目录只留运行时依赖 qrcode，
# 不带 vite / esbuild 等开发依赖，也不带原生二进制。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
RELEASE="$ROOT/release"

cd "$ROOT"

echo "==> 构建前端 (vite -> ui/)"
npm run build
rm -rf ui/*
cp -a dist/* ui/
rm -rf dist
cp -f logo.png ui/assets/favicon.png
sed -i 's/ crossorigin//g' ui/index.html

if [[ ! -d node_modules/qrcode ]]; then
  echo "错误: 未找到 node_modules/qrcode，请先 npm install" >&2
  exit 1
fi

echo "==> 清空 release/"
rm -rf "$RELEASE"
mkdir -p "$RELEASE"

echo "==> 复制插件文件"
cp -a \
  index.html \
  LICENSE \
  logo.png \
  package.json \
  package-lock.json \
  plugin.json \
  public \
  src \
  tspreload.js \
  ui \
  vite.config.js \
  webbridge \
  "$RELEASE/"

echo "==> 复制 node_modules，再去掉开发依赖和可选依赖"
cp -a node_modules "$RELEASE/node_modules"
(
  cd "$RELEASE"
  npm prune --omit=dev --omit=optional --ignore-scripts
)
find "$RELEASE/node_modules" -type f \( -name '*.map' -o -name '*.js.gz' \) -delete
find "$RELEASE/node_modules" -depth -type d -empty -delete
rm -f "$RELEASE/package-lock.json"

if [[ -e "$RELEASE/node_modules/esbuild" || -e "$RELEASE/node_modules/@esbuild" || -e "$RELEASE/node_modules/vite" ]]; then
  echo "错误: 发行包仍含 esbuild 或 vite" >&2
  exit 1
fi
if [[ ! -d "$RELEASE/node_modules/qrcode" ]]; then
  echo "错误: 发行包缺少运行时依赖 qrcode" >&2
  exit 1
fi

echo "==> 只留运行时实际加载的依赖，并检查原生二进制"
node - "$RELEASE" << 'EOF'
const fs = require("fs");
const path = require("path");
const root = path.resolve(process.argv[2]);
const nm = path.join(root, "node_modules");
const builtins = new Set([
  "assert", "buffer", "child_process", "cluster", "console", "constants", "crypto",
  "dgram", "dns", "domain", "events", "fs", "http", "https", "module", "net", "os",
  "path", "process", "punycode", "querystring", "readline", "stream", "string_decoder",
  "timers", "tls", "tty", "url", "util", "vm", "worker_threads", "zlib",
]);
const keepFiles = new Set();

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

function requiresOf(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (e) {
    return [];
  }
  text = stripComments(text);
  const out = [];
  const re = /require\(\s*["']([^"']+)["']\s*\)/g;
  let m;
  while ((m = re.exec(text))) {
    out.push(m[1]);
  }
  return out;
}

function resolveFile(p) {
  if (fs.existsSync(p) && fs.statSync(p).isFile()) {
    return p;
  }
  for (const ext of [".js", ".cjs", ".mjs", ".json"]) {
    if (fs.existsSync(p + ext) && fs.statSync(p + ext).isFile()) {
      return p + ext;
    }
  }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
    const pkgPath = path.join(p, "package.json");
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
        if (typeof pkg.main === "string" && pkg.main) {
          const main = resolveFile(path.resolve(p, pkg.main));
          if (main) {
            return main;
          }
        }
      } catch (e) {
        /* 继续找 index */
      }
    }
    return resolveFile(path.join(p, "index.js"));
  }
  return null;
}

function resolveBare(fromFile, spec) {
  let dir = path.dirname(fromFile);
  while (dir === root || dir.startsWith(root + path.sep)) {
    const resolved = resolveFile(path.join(dir, "node_modules", spec));
    if (resolved) {
      return resolved;
    }
    if (dir === root) {
      break;
    }
    dir = path.dirname(dir);
  }
  return null;
}

function visit(file) {
  const abs = path.resolve(file);
  if (keepFiles.has(abs) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    return;
  }
  keepFiles.add(abs);
  for (const spec of requiresOf(abs)) {
    if (spec.startsWith(".")) {
      const next = resolveFile(path.resolve(path.dirname(abs), spec));
      if (!next) {
        console.error("解析不到文件: " + spec + " （来自 " + abs + "）");
        process.exit(1);
      }
      visit(next);
      continue;
    }
    const name = spec.startsWith("node:") ? spec.slice(5) : spec;
    if (builtins.has(name) || name === "electron") {
      continue;
    }
    const next = resolveBare(abs, spec);
    if (!next) {
      console.error("发行包解析不到依赖: " + spec + " （来自 " + abs + "）");
      process.exit(1);
    }
    visit(next);
  }
}

visit(path.join(root, "tspreload.js"));

function owningPackageDir(file) {
  let dir = path.dirname(path.resolve(file));
  while (dir === nm || dir.startsWith(nm + path.sep)) {
    const parent = path.dirname(dir);
    const base = path.basename(dir);
    if (path.basename(parent) === "node_modules" && !base.startsWith("@")) {
      return dir;
    }
    const grand = path.dirname(parent);
    if (path.basename(parent).startsWith("@") && path.basename(grand) === "node_modules") {
      return dir;
    }
    if (dir === nm) {
      break;
    }
    dir = parent;
  }
  return null;
}

const keptPackages = new Set();
for (const file of [...keepFiles]) {
  const pkgDir = owningPackageDir(file);
  if (!pkgDir) {
    continue;
  }
  keptPackages.add(path.relative(nm, pkgDir));
  const pkgJson = path.join(pkgDir, "package.json");
  if (fs.existsSync(pkgJson)) {
    keepFiles.add(pkgJson);
  }
}

function sweep(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.lstatSync(p);
    if (st.isSymbolicLink()) {
      fs.unlinkSync(p);
      continue;
    }
    if (st.isDirectory()) {
      sweep(p);
      if (fs.readdirSync(p).length === 0) {
        fs.rmdirSync(p);
      }
      continue;
    }
    if (st.isFile() && !keepFiles.has(path.resolve(p))) {
      fs.unlinkSync(p);
    }
  }
}

if (!fs.existsSync(nm)) {
  console.error("缺少 node_modules");
  process.exit(1);
}
sweep(nm);
if (keptPackages.size === 0) {
  console.error("没有解析到任何运行时依赖");
  process.exit(1);
}
console.log("保留依赖: " + [...keptPackages].sort().join(", "));

const badExt = new Set([".exe", ".dll", ".so", ".dylib", ".node"]);
const hits = [];

function nativeKind(buf) {
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return "ELF";
  }
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) {
    return "PE";
  }
  if (buf.length >= 4) {
    const be = buf.readUInt32BE(0);
    if (be === 0xfeedface || be === 0xfeedfacf || be === 0xcafebabe) {
      return "Mach-O";
    }
    const b0 = buf[0], b1 = buf[1], b2 = buf[2], b3 = buf[3];
    if ((b0 === 0xce && b1 === 0xfa && b2 === 0xed && b3 === 0xfe)
      || (b0 === 0xcf && b1 === 0xfa && b2 === 0xed && b3 === 0xfe)) {
      return "Mach-O";
    }
  }
  return "";
}

function header(file) {
  let fd;
  try {
    fd = fs.openSync(file, "r");
    const buf = Buffer.alloc(4);
    const n = fs.readSync(fd, buf, 0, 4, 0);
    return nativeKind(buf.subarray(0, n));
  } catch (e) {
    return "";
  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
    }
  }
}

function flag(display, file) {
  const ext = path.extname(file).toLowerCase();
  if (badExt.has(ext)) {
    hits.push(display);
    return;
  }
  const kind = header(file);
  if (kind) {
    hits.push(display + " (" + kind + ")");
  }
}

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.lstatSync(p);
    if (st.isSymbolicLink()) {
      let real = "";
      try {
        real = fs.realpathSync(p);
      } catch (e) {
        continue;
      }
      const rel = path.relative(root, real);
      if (rel.startsWith("..") || path.isAbsolute(rel)) {
        flag(p + " -> " + real, real);
      }
      continue;
    }
    if (st.isDirectory()) {
      walk(p);
      continue;
    }
    if (st.isFile()) {
      flag(p, p);
    }
  }
}

walk(root);
if (hits.length) {
  console.error("发行包里有原生二进制，不能提交：");
  for (const h of hits) {
    console.error("  " + h);
  }
  process.exit(1);
}
console.log("原生文件检查通过");
EOF

echo ""
echo "打包完成: $RELEASE"
echo "release/ 只含二维码实际加载的依赖。安装包要在 uTools 开发者工具里打包成 .upxs。"
du -sh "$RELEASE" "$RELEASE/node_modules"
echo "文件数: $(find "$RELEASE" -type f | wc -l)"
