# Contributing

感谢你愿意改进 Qoder Design Kit！

1. Fork 并创建分支：`git checkout -b feat/your-change`
2. 安装依赖：`npm ci && npm run test:install`
3. 本地预览：`npm start` → http://127.0.0.1:4173
4. 提交前运行 `npm run verify`，其中 Rust 复核需要 Cargo。只调整网页时可以单独运行 `npm test`

## 原则

- 视觉规格记录在 [来源映射](SOURCE-MAPPING.md)。调整桌面或官网样式时说明所用版本、令牌和实测差异。
- Web 组件保持纯 CSS 和原生 JavaScript。Rust 层保持零运行时依赖。React 和 Vue 适配器由宿主框架加载。
- 桌面和官网分别引用 `--q-*` 和 `--qw-*` 变量。生成文件由同步器更新，避免手改后在下次同步中丢失。
- npm 包内不要添加官网预览图、品牌标志或用户数据。提交前检查 [素材许可](licenses/README.md)。

提交界面变更时请附上相关主题与视口尺寸的截图。
