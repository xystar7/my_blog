import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export interface MediaImage {
  name: string;
  size: number;
}

export const IMAGE_FILE_RE = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i;

/** 扫描 public/uploads 下的公开图片，供媒体浏览页与首页统计使用。 */
export function getMediaImages(): MediaImage[] {
  const uploadsDir = join(process.cwd(), 'public', 'uploads');
  let names: string[];
  try {
    names = readdirSync(uploadsDir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }

  return names
    .filter((name) => !name.startsWith('.') && IMAGE_FILE_RE.test(name))
    .map((name) => {
      try {
        const info = statSync(join(uploadsDir, name));
        return info.isFile() ? { name, size: info.size } : null;
      } catch {
        return null;
      }
    })
    .filter((image): image is MediaImage => image !== null)
    .sort((a, b) => b.name.localeCompare(a.name, 'zh-CN'));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
