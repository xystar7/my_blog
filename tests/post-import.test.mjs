import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import mammoth from 'mammoth';
import TurndownService from 'turndown';
import * as turndownPluginGfm from '@joplin/turndown-plugin-gfm';
import JSZip from 'jszip';
import fs from 'node:fs';
import vm from 'node:vm';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.Node = dom.window.Node;
globalThis.mammoth = mammoth;
globalThis.TurndownService = TurndownService;
globalThis.turndownPluginGfm = turndownPluginGfm;

await import('../public/admin/post-import.js');
const PostImport = globalThis.PostImport;

function makeFile(name, content, type) {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  return new File([bytes], name, { type: type || '' });
}

function assertRejectsWithName(promise, pattern) {
  return assert.rejects(promise, function (error) {
    assert.equal(error.name, 'PostImportError');
    assert.match(error.message, pattern);
    return true;
  });
}

test('Markdown frontmatter is imported and a duplicate leading H1 is removed', async function () {
  const source = [
    '---',
    'title: "导入测试"',
    'description: 来自 frontmatter 的摘要',
    'pubDate: 2026-12-19',
    'updatedDate: 2026-12-20',
    'category: 技术',
    'tags:',
    '  - Astro',
    '  - 博客',
    'draft: true',
    '---',
    '# 导入测试',
    '',
    '正文第一段。',
    '',
    '- 项目一',
    ''
  ].join('\n');
  const result = await PostImport.importFile(makeFile('source.md', source, 'text/markdown'));
  assert.equal(result.kind, 'markdown');
  assert.equal(result.sourceName, 'source.md');
  assert.equal(result.title, '导入测试');
  assert.equal(result.body, '正文第一段。\n\n- 项目一');
  assert.deepEqual(result.meta, {
    title: '导入测试',
    description: '来自 frontmatter 的摘要',
    pubDate: '2026-12-19',
    updatedDate: '2026-12-20',
    category: '技术',
    tags: ['Astro', '博客'],
    draft: true
  });
  assert.deepEqual(result.images, []);
  assert.deepEqual(result.warnings, []);
});

test('Markdown uses a leading H1 or the file name as its title', async function () {
  const fromHeading = await PostImport.importFile(makeFile('原稿.md', '# 正文里的标题\n\n一段正文'));
  assert.equal(fromHeading.title, '正文里的标题');
  assert.equal(fromHeading.body, '一段正文');
  const fromName = await PostImport.importFile(makeFile('没有_标题.md', '只有正文，没有标题。'));
  assert.equal(fromName.title, '没有 标题');
  assert.equal(fromName.body, '只有正文，没有标题。');
  assert.deepEqual(fromName.meta, {});
});

test('Plain text handles a UTF-8 BOM and splits bare lines into paragraphs', async function () {
  const result = await PostImport.importFile(makeFile('旅行_计划.txt', '\uFEFF第一行\n第二行'));
  assert.equal(result.kind, 'text');
  assert.equal(result.title, '旅行 计划');
  assert.equal(result.body, '第一行\n\n第二行');
  assert.deepEqual(result.meta, {});
  assert.deepEqual(result.warnings, []);
});

test('Plain text falls back to GB18030 and warns about the encoding', async function () {
  const gb18030Bytes = new Uint8Array([0xD6, 0xD0, 0xCE, 0xC4]);
  const result = await PostImport.importFile(makeFile('旧稿.txt', gb18030Bytes));
  assert.equal(result.body, '中文');
  assert.equal(result.title, '旧稿');
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /GB18030/);
});

test('Unsupported, empty, oversized, and legacy .doc files are rejected', async function () {
  await assertRejectsWithName(PostImport.importFile(makeFile('旧文档.doc', 'legacy')), /另存为.*\.docx/);
  await assertRejectsWithName(PostImport.importFile(makeFile('手册.pdf', 'pdf')), /不支持这种文件/);
  await assertRejectsWithName(PostImport.importFile(makeFile('空文件.txt', '')), /内容为空/);
  const oversized = {
    name: '过大.txt',
    type: 'text/plain',
    size: PostImport.MAX_FILE_BYTES + 1,
    arrayBuffer: async function () { return new ArrayBuffer(1); }
  };
  await assertRejectsWithName(PostImport.importFile(oversized), /超过 20 MB/);
});

test('HTML import uses article content, sanitizes dangerous markup, and keeps GFM tables', async function () {
  const source = [
    '<!doctype html><html><head>',
    '<title>网页标签标题</title>',
    '<meta name="description" content="网页摘要">',
    '</head><body>',
    '<nav>站点导航</nav>',
    '<article>',
    '<h1>文章标题</h1>',
    '<p>正文包含 <strong>加粗</strong> 和 <a href="javascript:alert(1)">危险链接</a>。</p>',
    '<p><img src="https://example.com/a.png" alt="示例图" onerror="alert(1)"></p>',
    '<table><thead><tr><th>列A</th><th>列B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>',
    '<script>window.__bad = true</script>',
    '</article>',
    '<footer>页脚</footer>',
    '</body></html>'
  ].join('\n');
  const result = await PostImport.importFile(makeFile('网页.html', source, 'text/html'));
  assert.equal(result.kind, 'html');
  assert.equal(result.title, '文章标题');
  assert.equal(result.meta.description, '网页摘要');
  assert.match(result.body, /\*\*加粗\*\*/);
  assert.match(result.body, /\| 列A\s*\| 列B\s*\|/);
  assert.match(result.body, /!\[示例图\]\(https:\/\/example\.com\/a\.png\)/);
  assert.ok(!result.body.includes('javascript:'));
  assert.ok(!result.body.includes('onerror'));
  assert.ok(!result.body.includes('站点导航'));
  assert.ok(!result.body.includes('页脚'));
  assert.ok(!result.body.includes('__bad'));
  const simple = await PostImport.importFile(makeFile('简单.html', '<html><head><title>简单页</title></head><body><p>只有正文</p></body></html>'));
  assert.equal(simple.title, '简单页');
  assert.equal(simple.body, '只有正文');
});

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const WP_NS = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const PIC_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=';
const IMAGE_PARAGRAPH = '<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="9525" cy="9525"/><wp:docPr id="1" name="Picture 1"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="pixel.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="9525" cy="9525"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';

async function makeDocx(bodyXml, options) {
  const opts = options || {};
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="' + W_NS + '" xmlns:r="' + R_NS + '" xmlns:wp="' + WP_NS + '" xmlns:a="' + A_NS + '" xmlns:pic="' + PIC_NS + '"><w:body>' + bodyXml + '<w:sectPr/></w:body></w:document>';
  zip.file('word/document.xml', documentXml);
  zip.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="' + W_NS + '"><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style></w:styles>');
  const rels = '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' + (opts.image ? '<Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>' : '');
  zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '</Relationships>');
  if (opts.image) zip.file('word/media/image1.png', Buffer.from(PNG_BASE64, 'base64'));
  return zip.generateAsync({ type: 'nodebuffer' });
}

test('DOCX import reads headings, formats text, and turns embedded images into tokens', async function () {
  const bodyXml = [
    '<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>Word 文章标题</w:t></w:r></w:p>',
    '<w:p><w:r><w:t>你好，Word。</w:t></w:r></w:p>',
    '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>加粗段落</w:t></w:r></w:p>',
    IMAGE_PARAGRAPH
  ].join('');
  const bytes = await makeDocx(bodyXml, { image: true });
  const result = await PostImport.importFile(new File([bytes], '采访 提纲.docx', { type: DOCX_MIME }));
  assert.equal(result.kind, 'docx');
  assert.equal(result.title, 'Word 文章标题');
  assert.match(result.body, /你好，Word。/);
  assert.match(result.body, /\*\*加粗段落\*\*/);
  assert.equal(result.images.length, 1);
  const image = result.images[0];
  assert.equal(image.contentType, 'image/png');
  assert.equal(image.extension, 'png');
  assert.equal(image.base64, PNG_BASE64);
  assert.ok(image.token.startsWith('__POST_IMPORT_IMAGE_'));
  assert.ok(result.body.includes(image.token));
  const replaced = PostImport.replaceImageTokens(result.body, result.images, '/uploads/test-image.png');
  assert.ok(replaced.includes('/uploads/test-image.png'));
  assert.ok(!replaced.includes(image.token));
});

test('the vendored browser mammoth bundle accepts the arrayBuffer input path', async function () {
  const bytes = await makeDocx('<w:p><w:r><w:t>浏览器 bundle 测试</w:t></w:r></w:p>');
  const previousMammoth = globalThis.mammoth;
  const previousBuffer = globalThis.Buffer;
  const previousWindowMammoth = dom.window.mammoth;
  try {
    globalThis.Buffer = undefined;
    const browserCode = fs.readFileSync(new URL('../public/admin/vendor/mammoth.browser.min.js', import.meta.url), 'utf8');
    vm.runInThisContext(browserCode, { filename: 'mammoth.browser.min.js' });
    const browserMammoth = dom.window.mammoth || globalThis.mammoth;
    assert.equal(typeof browserMammoth.convertToHtml, 'function');
    globalThis.mammoth = browserMammoth;
    const result = await PostImport.importFile(new File([bytes], 'browser.docx', { type: DOCX_MIME }));
    assert.equal(result.kind, 'docx');
    assert.match(result.body, /浏览器 bundle 测试/);
    assert.equal(result.title, 'browser');
  } finally {
    globalThis.mammoth = previousMammoth;
    globalThis.Buffer = previousBuffer;
    if (previousWindowMammoth === undefined) delete dom.window.mammoth;
    else dom.window.mammoth = previousWindowMammoth;
  }
});

test('Helpers handle extensions, file-name titles, and token replacement callbacks', function () {
  assert.equal(PostImport.extensionOf('a/b/My.Post.DOCX'), 'docx');
  assert.equal(PostImport.titleFromFileName('folder/我的_草稿.markdown'), '我的 草稿');
  const body = '前 ![](token-1) 后 ![](token-2)';
  const images = [{ token: 'token-1' }, { token: 'token-2' }];
  const replaced = PostImport.replaceImageTokens(body, images, function (image) { return image.token === 'token-1' ? 'A' : 'B'; });
  assert.equal(replaced, '前 ![](A) 后 ![](B)');
});
