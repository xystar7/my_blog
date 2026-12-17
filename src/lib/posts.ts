import { getCollection, type CollectionEntry } from 'astro:content';

/** 取全部文章（草稿仅在开发环境显示），按发布时间倒序 */
export async function getPublishedPosts(): Promise<CollectionEntry<'posts'>[]> {
  const posts = await getCollection('posts', ({ data }) =>
    import.meta.env.PROD ? data.draft !== true : true
  );
  return posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

/** 统计分类与标签 */
export function collectTaxonomy(posts: CollectionEntry<'posts'>[]) {
  const categories = new Map<string, number>();
  const tags = new Map<string, number>();

  for (const post of posts) {
    const category = post.data.category || '未分类';
    categories.set(category, (categories.get(category) ?? 0) + 1);
    for (const tag of post.data.tags) {
      tags.set(tag, (tags.get(tag) ?? 0) + 1);
    }
  }

  return {
    categories: [...categories.entries()].sort((a, b) => b[1] - a[1]),
    tags: [...tags.entries()].sort((a, b) => b[1] - a[1])
  };
}
