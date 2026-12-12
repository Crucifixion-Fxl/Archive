const escapeText = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const parse = html => new DOMParser().parseFromString(html,'text/html');
function posts(html) {
  const items = new Map();
  for (const match of html.matchAll(/<li data-page-item data-entry-id="([a-z0-9-]+)" data-folder="([a-z-]+)"[^>]*>[\s\S]*?<\/li>/g)) {
    const [entry,id,folder] = match;
    const block = html.match(new RegExp('<article [^>]*id="writing-detail-'+id+'"[^>]*>[\\s\\S]*?</article>'))?.[0];
    if (!block) throw Error('找不到原文 '+id);
    const template = document.createElement('template');
    template.innerHTML = block;
    const article = template.content.querySelector('article');
    const title = article.querySelector('h3').textContent;
    const source = article.dataset.markdown;
    const body = source ? decode(source) : block.slice(block.indexOf('</h3>')+5,block.lastIndexOf('</article>')).trim();
    items.set(id,{entry,block,id,title,folder,body,legacy:!source,css:article.className,images:{}});
  }
  return items;
}
async function editPost(post) {
  const {entry,block,...doc} = post;
  const bytes = new TextEncoder().encode(entry+block);
  doc.base = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
  return doc;
}
function renderBody(doc, preview=false) {
  let html = doc.body;
  if (!doc.legacy) {
    const md = new marked.Marked({extensions:[{
      name:'equation',level:'inline',start:src=>src.indexOf('$'),
      tokenizer(src) {
        const m = /^(?:\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$)/.exec(src);
        if (m) return {type:'equation',raw:m[0],text:m[1]||m[2],display:!!m[1]};
      },
      renderer(t) {return katex.renderToString(t.text,{output:'mathml',displayMode:t.display,throwOnError:false,maxSize:10});}
    }]});
    html = md.parse(html);
  }
  const root = DOMPurify.sanitize(html,{RETURN_DOM_FRAGMENT:true,USE_PROFILES:{html:true,mathMl:true},
    ADD_TAGS:['annotation'],ADD_ATTR:['encoding'],ALLOW_DATA_ATTR:false,
    FORBID_TAGS:['style','form','input','button','textarea','select','dialog','article','iframe','video','audio','source','link'],
    FORBID_ATTR:['style','name','srcset','autofocus','contenteditable']});
  const box = document.createElement('div');
  box.append(root);
  for (const el of box.querySelectorAll('[id]')) if (!doc.legacy || !el.matches('h4,h5,h6,section,figure,details')) el.removeAttribute('id');
  if (!doc.legacy) {
    let n=0;
    for (const h of box.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const node = document.createElement('h'+Math.min(6,Math.max(4,+h.tagName[1]+2)));
      node.id = 'section-'+doc.id+'-'+(++n);
      node.append(...h.childNodes);
      h.replaceWith(node);
    }
    for (const code of box.querySelectorAll('pre code')) {
      const language = code.className.replace('language-','');
      if (language && hljs.getLanguage(language)) code.innerHTML = hljs.highlight(code.textContent,{language}).value;
    }
  }
  for (const img of box.querySelectorAll('img')) {
    const path = img.getAttribute('src') || '';
    if (!/^images\/[\w./-]+$/.test(path) || path.includes('..')) { img.replaceWith('[请使用插图上传本地图片]'); continue; }
    if (preview) img.src = doc.images[path] || '../'+path;
  }
  for (const a of box.querySelectorAll('a')) if (!a.hasAttribute('href')) a.replaceWith(...a.childNodes);
  return box.innerHTML;
}
async function compose(html,doc) {
  const all = posts(html);
  const old = all.get(doc.id);
  if ((old && (await editPost(old)).base !== doc.base) || (!old && doc.base)) throw Error('线上文章已变化，请重新载入并合并修改');
  if (!/^[a-z0-9-]+$/.test(doc.id) || !/^[a-z-]+$/.test(doc.folder)) throw Error('文章标识无效');
  if (!doc.title.trim() || /[\\/\x00-\x1f]/.test(doc.title) || !doc.body.trim()) throw Error('请填写正文和标题，标题不能包含斜杠');
  for (const p of all.values()) if (p.id!==doc.id && p.folder===doc.folder && p.title===doc.title) throw Error('同一分类已有同名文章');
  const id = doc.id, title = escapeText(doc.title), target = 'writing-detail-'+id;
  const meta = old ? parse(old.entry).querySelector('.entry-meta').textContent : new Date().toISOString().slice(0,10);
  const entry = `<li data-page-item data-entry-id="${id}" data-folder="${doc.folder}">
              <a class="entry-button" id="writing-entry-${id}" aria-controls="${target}" href="#writing?item=${id}">
                <span class="entry-title">${title}</span><span class="entry-meta">${escapeText(meta)}</span>
              </a>
            </li>`;
  const attr = doc.legacy ? '' : ' data-markdown="'+encode(doc.body)+'"';
  const block = `<article class="${escapeText(old?.css||'writing-article')}" id="${target}" data-detail aria-labelledby="${target}-title" tabindex="0" hidden${attr}>
<h3 class="lecture-title" id="${target}-title">${title}</h3>
${renderBody(doc)}
</article>`;
  const anchor = old || all.values().next().value;
  const known = new Set([...html.matchAll(/<img [^>]*src="([^"]+)"/g)].map(m=>m[1]));
  for (const img of parse(block).querySelectorAll('img')) {
    const path=img.getAttribute('src');
    if(!known.has(path) && !doc.images[path]) throw Error('图片缺失，请重新插入 '+path);
  }
  for (const figure of parse(block).querySelectorAll('figure')) {
    if(!figure.querySelector('img')) throw Error('图注缺少图片');
  }
  if (!anchor && (!html.includes('<ul id="writing-list"') || !html.includes('<div class="reader-detail" data-reader="writing">')))
    throw Error('未找到文章列表，已停止发布');
  const next = !anchor ? html.replace(/<ul id="writing-list"[^>]*>/,tag=>tag+entry)
    .replace('<div class="reader-detail" data-reader="writing">',tag=>tag+block)
    : html.replace(anchor.entry,()=>entry+(old?'':'\n            '+anchor.entry))
    .replace(anchor.block,()=>block+(old?'':'\n            '+anchor.block));
  if (new TextEncoder().encode(next).length>1000000) throw Error('归档超过 1 MB，请先拆分归档');
  return next;
}
