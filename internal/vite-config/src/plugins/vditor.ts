import type { Plugin } from 'vite';

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, relative, resolve } from 'node:path';

/** Vditor 动态资源的响应类型，未列出的文件按二进制返回。 */
const contentTypes: Record<string, string> = {
  '.css': 'text/css',
  '.gif': 'image/gif',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** 资源 URL 按安装版本隔离；升级后 URL 改变，同版本资源可缓存一年。 */
const resourceCacheControl = 'public, max-age=31536000, immutable';

/**
 * 从 SmartMarkdown 实际依赖提供同版本资源，开发时直接读取，构建时写入产物。
 *
 * @returns 支持应用 base 路径的 Vite 插件
 * @throws Vditor 未安装或资源不可读取时抛出异常，避免生成缺失资源的产物。
 */
export function vditorAssetsPlugin(): Plugin {
  let files = new Map<string, string>();
  let assetPath = '';
  let base = '/';

  return {
    name: 'smart-boot:vditor-assets',
    configResolved(config) {
      // 从宿主应用解析依赖，避免共享构建包额外依赖编辑器。
      const require = createRequire(resolve(config.root, 'package.json'));
      const pluginRequire = createRequire(
        require.resolve('@vben/plugins/smart-markdown'),
      );
      const packagePath = pluginRequire.resolve('vditor/package.json');
      const { version } = JSON.parse(readFileSync(packagePath, 'utf8')) as {
        version: string;
      };
      const root = dirname(packagePath);
      assetPath = `vditor/${version}`;
      files = new Map(
        readdirSync(resolve(root, 'dist'), {
          recursive: true,
          withFileTypes: true,
        })
          .filter((entry) => entry.isFile())
          .map((entry) => {
            const file = resolve(entry.parentPath, entry.name);
            return [`/${relative(root, file).split('\\').join('/')}`, file];
          }),
      );
      base = new URL(config.base, 'http://localhost').pathname;
    },
    configureServer(server) {
      server.middlewares.use(`${base}${assetPath}`, (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          next();
          return;
        }
        // 只允许访问安装包中实际存在的文件，避免 URL 解码后越界读取。
        let file: string | undefined;
        try {
          file = files.get(decodeURIComponent(req.url?.split('?')[0] ?? ''));
        } catch {
          res.statusCode = 400;
          res.end();
          return;
        }
        if (!file) {
          res.statusCode = 404;
          res.end();
          return;
        }
        void readFile(file)
          .then((content) => {
            const etag = `"${createHash('sha256').update(content).digest('hex')}"`;
            res.setHeader('Cache-Control', resourceCacheControl);
            res.setHeader('ETag', etag);

            // GET/HEAD 使用弱比较；兼容浏览器刷新时的标签列表和通配符，避免重复传输。
            const notModified = req.headers['if-none-match']
              ?.split(',')
              .some((tag) => {
                const value = tag.trim();
                return value === '*' || value === etag || value === `W/${etag}`;
              });
            if (notModified) {
              res.statusCode = 304;
              res.end();
              return;
            }

            res.setHeader(
              'Content-Type',
              contentTypes[extname(file)] ?? 'application/octet-stream',
            );
            res.setHeader('Content-Length', content.length);
            res.end(req.method === 'HEAD' ? undefined : content);
          })
          .catch((error: unknown) => next(error));
      });
    },
    async generateBundle() {
      for (const [path, file] of files) {
        this.emitFile({
          type: 'asset',
          fileName: `${assetPath}${path}`,
          source: await readFile(file),
        });
      }
    },
  };
}
