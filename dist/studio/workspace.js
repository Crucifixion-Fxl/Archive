const paths = {
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  panel:'M9 3v18 M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z',
  split:'M12 3v18 M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Z',
  folder:'M2 8V6q0-2 2-2h6l3 3h7q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V8ZM2 10h20',
  note:'M5 2h9l5 5v15H5ZM13 2v6h6M9 12h6M9 16h6',
  back:'M19 12H5m6-6-6 6 6 6',right:'M9 6l6 6-6 6',
  new:'M12 5v14M5 12h14',search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  cloud:'M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8Z',
  edit:'M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM15 5l4 4',
  eye:'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  more:'M4 12h.8m6.8 0h.8m6.8 0h.8',
  history:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l3 2',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  list:'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',
  quote:'M4 6h6v7l-4 5H4l3-6H4ZM14 6h6v7l-4 5h-2l3-6h-3Z',
  code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  link:'M10 14l4-4M8 10l-3 3a5 5 0 0 0 7 7l3-3M16 14l3-3a5 5 0 0 0-7-7L9 7',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l6-6 6 6 3-3 3 3M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0'
};
function glyph(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('width',17);
  svg.setAttribute('height',17);
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML=`<path d="${paths[name]}" fill="none" stroke="currentColor" stroke-width="${name==='more'?3:1.75}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return svg;
}
for(const el of document.querySelectorAll('[data-icon]')){
  el.prepend(glyph(el.dataset.icon));
  if(el.title)el.setAttribute('aria-label',el.title);
}

const narrow=matchMedia('(max-width:760px)');
const overlay=matchMedia('(max-width:1050px)');
const folded=new Set(Array.from(document.getElementById('folder').options,opt=>opt.value));
function renderTree(){
  const tree=$('tree'),query=$('search').value.trim().toLowerCase();
  const matches=name=>name.toLowerCase().includes(query);
  tree.replaceChildren();
  function row(name,icon,action){
    const button=document.createElement('button');
    const label=document.createElement('span');
    label.textContent=name;
    if(icon)button.append(glyph(icon));
    button.append(label);
    button.title=name;
    button.onclick=action;
    tree.append(button);
    return button;
  }
  function group(name,key,icon){
    const button=row(name,icon,()=>{
      if(folded.has(key))folded.delete(key);else folded.add(key);
      renderTree();
      tree.querySelector('[data-group="'+key+'"]')?.focus({preventScroll:true});
    });
    button.dataset.group=key;
    if(!icon)button.className='group';
    button.setAttribute('aria-expanded',!folded.has(key));
    return !folded.has(key);
  }
  function file(name,value,nested=false){
    const button=row(name,'note',async()=>{
      if(value!==library.value){
        library.value=value;
        await library.onchange();
      }
      closeDrawer();
    });
    const line=document.createElement('div');
    line.className='file-row';
    const remove=document.createElement('button');
    remove.className='danger';
    remove.title=(nested?'删除已发布文章':'删除草稿')+' · '+name;
    remove.setAttribute('aria-label',remove.title);
    remove.append(glyph('trash'));
    remove.onclick=()=>confirmRemoval(value);
    button.replaceWith(line);
    line.append(button,remove);
    if(nested)button.className='nested';
    if(value===library.value)button.setAttribute('aria-current','page');
  }
  for(const list of library.children){
    const items=Array.from(list.children).filter(opt=>matches(opt.text));
    if(!items.length)continue;
    const type=items[0].value[0];
    if(!group(list.label,type))continue;
    if(type!=='p'){
      for(const item of items)file(item.text,item.value);
      continue;
    }
    for(const folder of $('folder').options){
      const posts=items.filter(item=>articles.get(item.value.slice(1)).folder===folder.value);
      if(!posts.length || !group(folder.text,folder.value,'folder'))continue;
      for(const post of posts)file(post.text,post.value,true);
    }
  }
  if(!tree.children.length)tree.textContent='没有匹配的文稿';
  $('delete-post').hidden=!articles.has(current.id);
  $('doc-name').textContent=current.title||'未命名草稿';
}
function closeDrawer(){
  document.body.classList.remove('drawer');
  $('workspace').inert=false;
}
function view(mode){
  document.body.dataset.view=mode;
  for(const button of document.querySelectorAll('button[data-view]')){
    button.setAttribute('aria-pressed',button.dataset.view===mode);
  }
}
function initWorkspace(){
  const preferred=()=>narrow.matches?'write':'split';
  view(preferred());
  narrow.onchange=()=>view(preferred());
  overlay.onchange=closeDrawer;
  for(const button of document.querySelectorAll('button[data-view]')){
    button.onclick=()=>view(button.dataset.view);
  }
  $('hide').onclick=()=>{
    if(!overlay.matches)document.body.classList.add('collapsed');
    closeDrawer();
    $('show').focus();
  };
  $('show').onclick=()=>{
    document.body.classList.remove('collapsed');
    if(overlay.matches){
      document.body.classList.add('drawer');
      $('workspace').inert=true;
    }
    $('hide').focus();
  };
  $('shade').onclick=closeDrawer;
  $('search').oninput=()=>{
    for(const option of $('folder').options){
      if($('search').value)folded.delete(option.value);
      else folded.add(option.value);
    }
    folded.delete('d');folded.delete('p');folded.delete('r');
    renderTree();
  };
  $('title').onkeydown=e=>{
    if(!e.isComposing && e.key==='Enter'){
      e.preventDefault();
      editor.focus();
    }
  };
  $('title').addEventListener('input',e=>{
    if(!e.isComposing && /[\r\n]/.test(e.target.value))e.target.value=e.target.value.replace(/[\r\n]+/g,' ');
  },true);
  function actions(open){
    $('actions').hidden=!open;
    $('more').setAttribute('aria-expanded',open);
  }
  document.addEventListener('click',e=>actions(!!e.target.closest('#more')&&$('actions').hidden));
  document.addEventListener('keydown',e=>{
    if($('modal').open)return;
    if(e.key==='Escape'){actions(false);closeDrawer();}
    if(!(e.metaKey||e.ctrlKey)||e.isComposing)return;
    const key=e.key.toLowerCase();
    if(key==='k'){
      e.preventDefault();$('show').click();$('search').focus();
    }
    if(e.target===editor && (key==='b'||key==='i')){
      e.preventDefault();format(key==='b'?'bold':'italic');
    }
  });
  for(const button of document.querySelectorAll('[data-format]')){
    button.onmousedown=e=>e.preventDefault();
    button.onclick=()=>format(button.dataset.format);
  }
}
function format(kind){
  const md={
    heading:['## ','','标题'],bold:['**','**','粗体'],italic:['_','_','斜体'],
    list:['- ','','列表项'],quote:['> ','','引用'],code:['`','`','code'],
    math:['$','$','x'],link:['[','](https://)','链接']
  };
  const html={
    heading:['<h4>','</h4>'],bold:['<strong>','</strong>'],italic:['<em>','</em>'],
    list:['<ul><li>','</li></ul>'],quote:['<blockquote>','</blockquote>'],
    code:['<code>','</code>'],link:['<a href="https://">','</a>']
  };
  const {selectionStart:start,selectionEnd:end,value}=editor;
  const selected=value.slice(start,end)||md[kind][2];
  let [before,after]=current.legacy?html[kind]||['','']:md[kind];
  if(['heading','list','quote'].includes(kind)&&start&&value[start-1]!=='\n')before='\n'+before;
  let insert=before+selected+after;
  if(current.legacy&&kind==='math')insert=katex.renderToString(selected,{output:'mathml',throwOnError:false});
  editor.focus();
  if(!document.execCommand('insertText',false,insert)){
    editor.setRangeText(insert,start,end,'end');
    changed();
  }
  if(current.legacy&&kind==='math')return;
  editor.setSelectionRange(start+before.length,start+before.length+selected.length);
}
