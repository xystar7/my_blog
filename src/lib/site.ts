import site from '../data/site.json';

const rawBase = import.meta.env.BASE_URL || '/';

/** 去掉结尾斜杠后的 base，项目站点为 '/repo'，用户站点为 '' */
export const basePrefix = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;

/** 给站内绝对路径加上 base 前缀，例如 url('/about') -> '/repo/about' */
export function url(path: string): string {
  if (!path) return basePrefix || '/';
  if (/^(https?:)?\/\//.test(path) || path.startsWith('#') || path.startsWith('mailto:')) {
    return path;
  }
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${basePrefix}${clean}` || '/';
}

/** 资源前缀，用于 public/ 下的静态文件（样式、图标、上传图片） */
export function asset(path: string): string {
  return url(path);
}

/** 图片地址：支持站内绝对路径、完整 URL，并避免重复添加 base 前缀 */
export function publicImageUrl(path: string): string {
  const value = String(path || '').trim();
  if (!value) return '';
  if (/^(https?:)?\/\//i.test(value)) return value;
  const clean = value.startsWith('/') ? value : `/${value}`;
  if (basePrefix && (clean === basePrefix || clean.startsWith(`${basePrefix}/`))) return clean;
  return url(clean);
}

/** 判断导航项是否处于激活状态 */
export function isActive(pathname: string, href: string): boolean {
  const normalize = (value: string) => {
    const withoutBase = basePrefix && value.startsWith(basePrefix)
      ? value.slice(basePrefix.length)
      : value;
    const trimmed = withoutBase.replace(/\/+$/, '');
    return trimmed === '' ? '/' : trimmed;
  };
  const current = normalize(pathname);
  const target = normalize(href);
  if (target === '/') return current === '/';
  return current === target || current.startsWith(`${target}/`);
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function estimateReadingMinutes(text: string): number {
  const length = text.replace(/\s+/g, '').length;
  return Math.max(1, Math.round(length / 400));
}

export function repoUrl(): string {
  const { owner, name } = site.repo;
  return `https://github.com/${owner}/${name}`;
}

export function newIssueUrl(title: string, body: string, label?: string): string {
  const { owner, name } = site.repo;
  const params = new URLSearchParams({ title, body });
  if (label) params.set('labels', label);
  return `https://github.com/${owner}/${name}/issues/new?${params.toString()}`;
}
