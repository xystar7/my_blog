(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.PostImport = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var MAX_FILE_BYTES = 20 * 1024 * 1024;
  var EXTENSION_KINDS = {
    docx: 'docx',
    doc: 'doc',
    txt: 'text',
    text: 'text',
    md: 'markdown',
    markdown: 'markdown',
    html: 'html',
    htm: 'html'
  };
  var MIME_KINDS = {
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/msword': 'doc',
    'text/plain': 'text',
    'text/markdown': 'markdown',
    'text/x-markdown': 'markdown',
    'text/html': 'html'
  };
  var IMAGE_EXTENSIONS = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/bmp': 'bmp',
    'image/svg+xml': 'svg'
  };
  var REMOVED_ELEMENTS = 'script,style,noscript,template,iframe,frame,frameset,object,embed,form,input,button,select,option,textarea,link,meta,base,svg,canvas,video,audio,picture,source,track';

  function fail(message) {
    var error = new Error(message);
    error.name = 'PostImportError';
    throw error;
  }

  function extensionOf(fileName) {
    var base = String(fileName || '').split(/[\\/]/).pop();
    var dot = base.lastIndexOf('.');
    return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
  }

  function titleFromFileName(fileName) {
    var base = String(fileName || '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
    var title = base.replace(/_+/g, ' ').replace(/[\t ]+/g, ' ').trim();
    return title || '未命名文章';
  }

  function normalizeSpaces(value) {
    return String(value == null ? '' : value).replace(/[\s\u00a0]+/g, ' ').trim();
  }

  function normalizeNewlines(value) {
    return String(value == null ? '' : value).replace(/\r\n?/g, '\n');
  }

  function kindForFile(file) {
    var extension = extensionOf(file.name);
    var kind = EXTENSION_KINDS[extension] || MIME_KINDS[String(file.type || '').toLowerCase()] || '';
    if (!kind) {
      fail('不支持这种文件。请选择 .docx、.txt、.md 或 .html 文件。');
    }
    if (kind === 'doc') {
      fail('暂不支持旧版 .doc 文件。请用 Word 打开后“另存为” .docx，再重新导入。');
    }
    return kind;
  }

  async function arrayBufferOf(file) {
    if (file instanceof ArrayBuffer) return file;
    if (ArrayBuffer.isView(file)) return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
    if (file && typeof file.arrayBuffer === 'function') return await file.arrayBuffer();
    fail('无法读取这个文件。请刷新页面后重试。');
  }

  function decodeTextBytes(buffer) {
    var bytes = new Uint8Array(buffer);
    var text;
    var encoding = 'utf-8';
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      text = new TextDecoder('utf-8').decode(bytes.subarray(3));
    } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
      encoding = 'utf-16le';
      text = new TextDecoder('utf-16le').decode(bytes.subarray(2));
    } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      encoding = 'utf-16be';
      text = new TextDecoder('utf-16be').decode(bytes.subarray(2));
    } else {
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch (utf8Error) {
        try {
          text = new TextDecoder('gb18030', { fatal: true }).decode(bytes);
          encoding = 'gb18030';
        } catch (gbError) {
          try {
            text = new TextDecoder('windows-1252').decode(bytes);
            encoding = 'windows-1252';
          } catch (fallbackError) {
            fail('无法识别这个文本文件的编码。请将文件另存为 UTF-8 后重试。');
          }
        }
      }
    }
    return { text: String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), encoding: encoding };
  }

  function parseScalar(raw) {
    var value = String(raw).trim();
    if (value === 'true') return true;
    if (value === 'false') return false;
    if (value === 'null' || value === '~') return null;
    if (value.length >= 2 && value[0] === '"' && value[value.length - 1] === '"') {
      try { return JSON.parse(value); } catch (error) { return value.slice(1, -1); }
    }
    if (value.length >= 2 && value[0] === "'" && value[value.length - 1] === "'") {
      return value.slice(1, -1).replace(/''/g, "'");
    }
    if (value[0] === '[' && value[value.length - 1] === ']') return parseInlineList(value);
    return value;
  }

  function parseInlineList(raw) {
    try {
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch (error) {}
    var inner = raw.trim().slice(1, -1);
    var items = [];
    var buffer = '';
    var quote = '';
    for (var i = 0; i < inner.length; i++) {
      var character = inner[i];
      if (quote) {
        buffer += character;
        if (character === '\\' && i + 1 < inner.length) { buffer += inner[++i]; }
        else if (character === quote) quote = '';
      } else if (character === '"' || character === "'") {
        quote = character;
        buffer += character;
      } else if (character === ',') {
        items.push(parseScalar(buffer));
        buffer = '';
      } else {
        buffer += character;
      }
    }
    if (buffer.trim()) items.push(parseScalar(buffer));
    return items;
  }

  function parseYamlAttributes(source) {
    var result = {};
    var lines = String(source).split('\n');
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim() || /^\s*#/.test(line)) { i++; continue; }
      var match = /^([^\s:#][^:]*?)\s*:\s*(.*)$/.exec(line);
      if (!match) { i++; continue; }
      var key = match[1].trim().replace(/^["']|["']$/g, '');
      var raw = match[2].trim();
      if (/^[|>][+-]?$/.test(raw)) {
        var block = [];
        var j = i + 1;
        while (j < lines.length && (lines[j].trim() === '' || /^\s+/.test(lines[j]))) {
          block.push(lines[j].replace(/^ {1,2}/, ''));
          j++;
        }
        result[key] = (raw[0] === '>' ? block.join(' ') : block.join('\n')).trim();
        i = j;
        continue;
      }
      if (raw === '') {
        var list = [];
        var k = i + 1;
        while (k < lines.length) {
          var listMatch = /^\s*-\s+(.*)$/.exec(lines[k]);
          if (!listMatch) break;
          list.push(parseScalar(listMatch[1].trim()));
          k++;
        }
        if (list.length) { result[key] = list; i = k; continue; }
        result[key] = '';
        i++;
        continue;
      }
      result[key] = parseScalar(raw);
      i++;
    }
    return result;
  }

  function parseFrontMatter(text) {
    var match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?=\n|$)/.exec(text);
    if (!match) return null;
    return {
      attributes: parseYamlAttributes(match[1]),
      body: text.slice(match[0].length).replace(/^\n+/, '')
    };
  }

  function normalizeDateValue(value) {
    if (value instanceof Date && !isNaN(value.getTime())) return value.toISOString().slice(0, 10);
    var match = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/.exec(String(value || '').trim());
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return match[1] + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
  }

  function tagsFromValue(value) {
    var source = Array.isArray(value) ? value : (typeof value === 'string' ? value.split(',') : []);
    return source.map(function (tag) { return normalizeSpaces(tag); }).filter(Boolean);
  }

  function metaFromAttributes(attributes, warnings) {
    var meta = {};
    var title = normalizeSpaces(Array.isArray(attributes.title) ? attributes.title[0] : attributes.title);
    if (title) meta.title = title;
    var descriptionValue = attributes.description !== undefined ? attributes.description : (attributes.excerpt !== undefined ? attributes.excerpt : attributes.summary);
    if (descriptionValue !== undefined && descriptionValue !== null) meta.description = normalizeSpaces(descriptionValue);
    var dateValue = attributes.pubDate !== undefined ? attributes.pubDate : attributes.date;
    if (dateValue !== undefined && dateValue !== null && String(dateValue).trim() !== '') {
      var pubDate = normalizeDateValue(dateValue);
      if (pubDate) meta.pubDate = pubDate;
      else warnings.push('发布日期的格式无法识别，已保留当前值。');
    }
    if (attributes.updatedDate !== undefined && attributes.updatedDate !== null && String(attributes.updatedDate).trim() !== '') {
      var updatedDate = normalizeDateValue(attributes.updatedDate);
      if (updatedDate) meta.updatedDate = updatedDate;
      else warnings.push('更新日期的格式无法识别，已保留当前值。');
    }
    if (attributes.category !== undefined && attributes.category !== null) meta.category = normalizeSpaces(Array.isArray(attributes.category) ? attributes.category[0] : attributes.category);
    if (attributes.tags !== undefined && attributes.tags !== null) meta.tags = tagsFromValue(attributes.tags);
    if (typeof attributes.draft === 'boolean') meta.draft = attributes.draft;
    else if (attributes.draft === 'true' || attributes.draft === 'false') meta.draft = attributes.draft === 'true';
    return meta;
  }

  function plainInlineTitle(markdown) {
    return normalizeSpaces(String(markdown || '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>/g, '')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\*\*|__|~~|[*_]/g, '')
      .replace(/\\([\\`*_{}\[\]()#+\-.!>])/g, '$1'));
  }

  function leadingH1(markdown) {
    var lines = markdown.split('\n');
    var first = 0;
    while (first < lines.length && lines[first].trim() === '') first++;
    if (first >= lines.length) return null;
    var match = /^ {0,3}#(?!#)[ \t]+(.+?)[ \t]*$/.exec(lines[first]);
    if (!match) return null;
    var headingText = plainInlineTitle(match[1].replace(/[ \t]+#+[ \t]*$/, '').trim());
    return {
      text: headingText,
      rest: lines.slice(first + 1).join('\n').replace(/^\n+/, '')
    };
  }

  function plainTextBody(text) {
    var normalized = normalizeNewlines(text).replace(/^\uFEFF/, '');
    if (!/\n[ \t]*\n/.test(normalized)) {
      normalized = normalized.split('\n').map(function (line) { return line.trim(); }).filter(Boolean).join('\n\n');
    }
    return normalized.trim();
  }

  function getTurndownService() {
    if (typeof root.TurndownService !== 'function') {
      fail('HTML 转换组件未加载，请刷新后台页面后重试。');
    }
    var service = new root.TurndownService({
      headingStyle: 'atx',
      hr: '---',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
      emDelimiter: '*',
      strongDelimiter: '**',
      linkStyle: 'inlined'
    });
    if (root.turndownPluginGfm && typeof root.turndownPluginGfm.gfm === 'function') {
      service.use(root.turndownPluginGfm.gfm);
    }
    return service;
  }

  function isUnsafeUrl(value, isImage) {
    var compact = String(value || '').replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
    if (!compact) return true;
    if (/^(javascript|vbscript|file|filesystem):/.test(compact)) return true;
    if (isImage) {
      if (/^data:/.test(compact)) return !/^data:image\/(png|jpe?g|gif|webp|bmp|avif);/.test(compact);
      return false;
    }
    return /^data:/.test(compact);
  }

  function cleanHtmlDocument(doc) {
    var removed = doc.body.querySelectorAll(REMOVED_ELEMENTS);
    for (var r = 0; r < removed.length; r++) removed[r].remove();
    if (doc.body) {
      var walker = doc.createTreeWalker(doc.body, 128);
      var comments = [];
      while (walker.nextNode()) comments.push(walker.currentNode);
      for (var c = 0; c < comments.length; c++) comments[c].remove();
    }
    var elements = doc.body.querySelectorAll('*');
    for (var e = 0; e < elements.length; e++) {
      var element = elements[e];
      var tag = element.tagName.toLowerCase();
      if (tag === 'a' && element.hasAttribute('href')) {
        var href = element.getAttribute('href');
        if (isUnsafeUrl(href, false)) element.removeAttribute('href');
      }
      if (tag === 'img') {
        var src = element.getAttribute('src') || '';
        if (!src.trim() || isUnsafeUrl(src, true)) {
          var alt = element.getAttribute('alt') || '';
          if (alt.trim()) element.replaceWith(doc.createTextNode(alt));
          else element.remove();
          continue;
        }
      }
      for (var a = element.attributes.length - 1; a >= 0; a--) {
        var name = element.attributes[a].name.toLowerCase();
        if (/^on/.test(name) || name === 'style' || name === 'srcset' || name === 'formaction' || name === 'xlink:href' || (name === 'src' && tag !== 'img')) {
          element.removeAttribute(element.attributes[a].name);
        }
      }
    }
  }

  function extractHtmlArticle(fileName, html, kind, warnings) {
    if (typeof root.DOMParser !== 'function') fail('HTML 解析组件不可用，无法导入。');
    var doc = new root.DOMParser().parseFromString(html || '', 'text/html');
    var scope = doc.querySelector('article') || doc.querySelector('main') || doc.body;
    var heading = scope.querySelector('h1') || doc.body.querySelector('h1');
    var headingText = heading ? normalizeSpaces(heading.textContent) : '';
    var documentTitle = doc.querySelector('title') ? normalizeSpaces(doc.querySelector('title').textContent) : '';
    var title = headingText || documentTitle || titleFromFileName(fileName);
    if (headingText) heading.remove();
    var meta = {};
    var descriptionNode = doc.querySelector('meta[name="description"]') || doc.querySelector('meta[property="og:description"]');
    if (descriptionNode && descriptionNode.getAttribute('content')) {
      var description = normalizeSpaces(descriptionNode.getAttribute('content'));
      if (description) meta.description = description;
    }
    cleanHtmlDocument(doc);
    var contentHtml = scope === doc.body ? doc.body.innerHTML : scope.innerHTML;
    var body = getTurndownService().turndown(contentHtml).replace(/\r\n?/g, '\n').trim();
    if (!headingText && heading && heading.textContent.trim() === '') warningOnce(warnings, '首个 H1 标题为空，已跳过。');
    return { kind: kind, title: title || titleFromFileName(fileName), body: body, meta: meta, images: [], warnings: warnings };
  }

  function warningOnce(warnings, message) {
    if (warnings.indexOf(message) === -1) warnings.push(message);
  }

  function finaliseWarnings(warnings) {
    var unique = [];
    for (var i = 0; i < warnings.length; i++) {
      if (warnings[i] && unique.indexOf(warnings[i]) === -1) unique.push(warnings[i]);
    }
    if (unique.length > 8) {
      var extra = unique.length - 8;
      unique = unique.slice(0, 8);
      unique.push('另有 ' + extra + ' 条提示未显示。');
    }
    return unique;
  }

  async function importDocx(fileName, buffer, warnings) {
    if (!root.mammoth || !root.mammoth.convertToHtml || !root.mammoth.images) {
      fail('Word 文档解析组件未加载，请刷新后台页面后重试。');
    }
    var images = [];
    var ordinal = 0;
    var tokenPrefix = '__POST_IMPORT_IMAGE_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 100000).toString(36) + '_';
    var convertImage = root.mammoth.images.imgElement(function (image) {
      var index = ordinal++;
      var contentType = String(image.contentType || '').toLowerCase();
      var extension = IMAGE_EXTENSIONS[contentType];
      if (!extension) {
        warningOnce(warnings, 'Word 文档中的图片格式（' + (contentType || '未知') + '）暂不支持，已跳过。');
        return Promise.resolve({ src: '' });
      }
      return image.readAsBase64String().then(function (base64) {
        if (!base64) { warningOnce(warnings, 'Word 文档中的一张图片没有读取到数据，已跳过。'); return { src: '' }; }
        var token = tokenPrefix + index + '__';
        images.push({ token: token, contentType: contentType, base64: base64, extension: extension });
        return { src: token };
      }).catch(function () {
        warningOnce(warnings, 'Word 文档中的一张图片读取失败，已跳过。');
        return { src: '' };
      });
    });
    var input = { arrayBuffer: buffer };
    if (root.Buffer && typeof root.Buffer.from === 'function') {
      input.buffer = root.Buffer.from(buffer);
    }
    var result;
    try {
      result = await root.mammoth.convertToHtml(input, {
        convertImage: convertImage,
        styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"]
      });
    } catch (error) {
      fail('无法解析这个 Word 文档。请确认文件未损坏，且格式为 .docx。');
    }
    if (result.messages && result.messages.length) {
      for (var i = 0; i < result.messages.length; i++) {
        var message = result.messages[i];
        if (message && message.message) warningOnce(warnings, 'Word 文档提示：' + message.message);
      }
    }
    var article = extractHtmlArticle(fileName, result.value || '', 'docx', warnings);
    article.images = images;
    return article;
  }

  async function importFile(file) {
    if (!file || !file.name) fail('没有选择有效的文件。');
    var kind = kindForFile(file);
    var size = typeof file.size === 'number' ? file.size : null;
    if (size === 0) fail('文件内容为空，无法导入。');
    if (size !== null && size > MAX_FILE_BYTES) fail('文件超过 20 MB，无法导入。请精简文件后重试。');
    var buffer = await arrayBufferOf(file);
    if (!buffer || !buffer.byteLength) fail('文件内容为空，无法导入。');
    if (buffer.byteLength > MAX_FILE_BYTES) fail('文件超过 20 MB，无法导入。请精简文件后重试。');
    var warnings = [];
    var result;
    if (kind === 'docx') {
      result = await importDocx(file.name, buffer, warnings);
    } else {
      var decoded = decodeTextBytes(buffer);
      if (decoded.encoding === 'gb18030' || decoded.encoding === 'windows-1252') {
        warnings.push('文件不是有效的 UTF-8，已按 ' + decoded.encoding.toUpperCase() + ' 读取，请检查正文有无乱码。');
      }
      if (kind === 'text') {
        var body = plainTextBody(decoded.text);
        if (!body) fail('文件只有空行，无法导入。');
        result = { kind: 'text', title: titleFromFileName(file.name), body: body, meta: {}, images: [], warnings: warnings };
      } else if (kind === 'markdown') {
        var parsed = parseFrontMatter(decoded.text);
        var attributes = parsed ? parsed.attributes : {};
        var meta = metaFromAttributes(attributes, warnings);
        var markdownBody = parsed ? parsed.body : decoded.text;
        var heading = leadingH1(markdownBody);
        var title = meta.title || '';
        if (heading) {
          if (!title) { title = heading.text; markdownBody = heading.rest; }
          else if (heading.text && heading.text === title) { markdownBody = heading.rest; }
        }
        if (!title) title = titleFromFileName(file.name);
        result = { kind: 'markdown', title: title, body: markdownBody.replace(/^\n+/, '').trim(), meta: meta, images: [], warnings: warnings };
      } else {
        result = extractHtmlArticle(file.name, decoded.text, 'html', warnings);
      }
    }
    result.sourceName = file.name;
    result.warnings = finaliseWarnings(warnings);
    return result;
  }

  function replaceImageTokens(body, images, replacement) {
    var output = String(body == null ? '' : body);
    for (var i = 0; i < (images || []).length; i++) {
      var image = images[i];
      var value = typeof replacement === 'function' ? replacement(image) : replacement;
      output = output.split(image.token).join(value);
    }
    return output;
  }

  return {
    MAX_FILE_BYTES: MAX_FILE_BYTES,
    importFile: importFile,
    replaceImageTokens: replaceImageTokens,
    extensionOf: extensionOf,
    titleFromFileName: titleFromFileName
  };
});
