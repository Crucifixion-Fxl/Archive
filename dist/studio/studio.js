const $ = id => document.getElementById(id);
const editor = $('text'), preview = $('preview'), library = $('library');
const docs = new Map(), remote = new Map();
const remoteVersions=new Map();
let connecting=false;
let remembered=false;
let protectedLogin=false;
let enteringToken=false;
function loginLabel(){
  if(local)return 'GitHub ✓';
  if(protectedLogin)return connected?'GitHub · 已解锁':'GitHub · 已锁定';
  return remembered?'GitHub · 已记住':'断开 GitHub';
}
let restoring=false;
let draftSync=false;
let draftNotice='';
let articles = new Map(), current, db, connected=false, timer, drawing, busy=false;
const status = msg => $('status').textContent = msg;
const fail = err => status(err.status===409 || err.status===422 ? '版本冲突，已保留本地修改。请先导出，再从历史恢复云端版本。' : err.message);
function request(req) {
  return new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}
async function persist(doc) {
  if (!db) throw Error('本机存储不可用，请导出备份');
  const tx=db.transaction('drafts','readwrite');
  tx.objectStore('drafts').put(doc);
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
}
function menu() {
  library.replaceChildren();
  function group(name,items) {
    const el=document.createElement('optgroup');
    el.label=name;
    for (const [label,value] of items) el.append(new Option(label,value));
    if (el.children.length) library.append(el);
  }
  group('我的草稿',Array.from(docs.values(),d=>[d.title||'未命名草稿','d'+d.id]));
  group('云端草稿',Array.from(remote).filter(([id])=>!docs.has(id)).map(([id,title])=>[title,'r'+id]));
  group('已发布',Array.from(articles.values(),p=>[p.title,'p'+p.id]));
  library.value='d'+current.id;
  $('publish').textContent=articles.has(current.id)?'更新发布':'发布';
  renderTree();
}
function draw() {
  const h=document.createElement('h3');
  h.textContent=current.title||'未命名草稿';
  preview.innerHTML=renderBody(current,true);
  preview.prepend(h);
  $('count').textContent=current.body.replace(/\s/g,'').length+' 字符';
}
function openDoc(doc) {
  current=doc;
  docs.set(doc.id,doc);
  try {localStorage.setItem('last-writing',doc.id);} catch {}
  $('title').value=doc.title;
  $('folder').value=doc.folder;
  editor.value=doc.body;
  $('mode').textContent=doc.legacy?'HTML · 保留原文结构':'MARKDOWN';
  $('result').textContent='';
  editor.scrollTop=preview.scrollTop=0;
  menu();draw();
  status(doc.dirty?'本地草稿':doc.sha?'已同步':'本机编辑');
}
function create() {
  openDoc({id:'note-'+crypto.randomUUID(),title:'',folder:'systems-notes',body:'',images:{}});
  $('title').focus();
}
function changed() {
  const d=current;
  Object.assign(d,{title:$('title').value,body:editor.value,folder:$('folder').value,dirty:true,updated:Date.now()});

  clearTimeout(drawing);
  drawing=setTimeout(draw,100);
  if(library.selectedOptions[0].text!==(d.title||'未命名草稿')){
    library.selectedOptions[0].text=d.title||'未命名草稿';
    renderTree();
  }
  status('保存中…');
  persist(d).then(()=>{if(current===d)status(draftSync?'已保存到本机 · 等待同步':'已保存到本机');}).catch(fail);
  clearTimeout(timer);
  if (draftSync) timer=setTimeout(sync,4000);
}
async function sync() {
  if (!draftSync || busy) return;
  busy=true;
  const started=Date.now();
  try {
    for (const d of docs.values()) {
      if (!d.dirty || !(d.title||d.body)) continue;
      const copy=structuredClone(d);
      copy.dirty=false;
      for (const path of Object.keys(copy.images)) if(!copy.body.includes(path)) delete copy.images[path];
      if (current===d) status('正在同步私有仓库…');
      d.sha=await saveDraft(copy);
      d.dirty=d.updated!==copy.updated;
      await persist(d);
      if (current===d && !d.dirty) status('✓ 已同步至私有仓库');
    }
  } catch(e) {
    if(e.status===403 || e.status===404)disableDraftSync(e);
    else fail(e);
  }
  finally {busy=false;if(draftSync && Array.from(docs.values()).some(d=>d.dirty && d.updated>started))timer=setTimeout(sync,4000);}
}
function disableDraftSync(error){
  draftSync=false;
  draftNotice='未启用云端草稿，修改仅保存在本机。'+error.message;
  remote.clear();
  remoteVersions.clear();
  menu();
  status(draftNotice);
}
async function connect(){
  if(connecting || busy)return;
  connecting=true;
  draftNotice='';
  draftSync=false;
  remote.clear();
  remoteVersions.clear();
  try {
    articles=posts(decode((await api('Archive/contents/dist/archive.html')).content));
    connected=true;
    $('connect').textContent=loginLabel();
    menu();
    // Publishing only needs Archive. Private backup has separate permissions.
    if (!(await api(draftsRepo)).private) throw Error('未确认草稿仓库为私有。');
    let list=[];
    if(local){
      try {list=await api(draftsRepo+'/contents/drafts');}catch(e){if(e.status!==404)throw e;}
    } else {
      const root=await api(draftsRepo+'/contents');
      if(root.some(entry=>entry.type==='dir' && entry.name==='drafts'))
        list=await api(draftsRepo+'/contents/drafts');
    }
    for(const file of list) if (/^[a-z0-9-]+\.json$/.test(file.name)) {
      const id=file.name.slice(0,-5);
      remote.set(id,id);
      remoteVersions.set(id,file.sha);
      const d=docs.get(id);
      if(d && d.sha!==file.sha && !d.dirty) {
        const newer=await readDraft(id);
        if(!d.dirty) {
          docs.set(id,newer);
          if(current===d)openDoc(newer);
          await persist(newer);
        }
      }
    }
    draftSync=true;
    status('已连接 · 私有草稿');
    menu();
    await sync();
    for (const [id] of remote) {
      if (!draftSync) break;
      if (!docs.has(id)) {
        const doc=await readDraft(id);
        remote.set(id,doc.title||'未命名草稿');
        menu();
      }
    }
  } catch(e) {
    if(connected && e.status!==401)disableDraftSync(e);
    else {
      connected=false;
      draftSync=false;
      credential='';
      $('connect').textContent='连接 GitHub';
      fail(e);
    }
  }
  finally {connecting=false;}
}
function modal(title) {
  $('caption').textContent=title;
  $('options').replaceChildren();
  if(!$('modal').open)$('modal').showModal();
  return $('options');
}
function option(text,action) {
  const b=document.createElement('button');
  b.textContent=text;
  b.onclick=async()=>{b.disabled=true;try{await action();if(b.isConnected)$('modal').close();}catch(e){fail(e);$('modal').close();}};
  $('options').append(b);
  return b;
}
$('close').onclick=()=>$('modal').close();
async function forgetLogin(){
  await deviceLogin.forget();
  protectedLogin=remembered=false;
  disconnect();
  status('已清除本浏览器保存的令牌，本机草稿仍保留');
}
function disconnect(){
  credential='';
  remoteVersions.clear();
  remote.clear();
  connected=false;
  draftSync=false;
  draftNotice='';
  $('connect').textContent=protectedLogin?loginLabel():'连接 GitHub';
  menu();
}
$('connect').onclick=()=>{
  if(restoring || connecting || busy)return status('正在同步，请稍后重试');
  if (local) return connect();
  if(remembered){
    const box=modal('GitHub 连接');
    box.textContent=protectedLogin?'密码仅用于此浏览器。忘记密码时可清除令牌后重新连接。':'这台设备会自动连接 GitHub。清除后，本机草稿仍会保留。';
    if(protectedLogin){
      if(connected)option('立即锁定',()=>{disconnect();status('已锁定，草稿仅保存在本机');});
      else option('输入发布密码',()=>passwordDialog(false));
    }else if(connected)option('设置发布密码',()=>passwordDialog(true));
    else option('重新连接',restoreLogin);
    option('更换令牌',()=>{disconnect();requestConnection(false);});
    option('断开并清除令牌',forgetLogin).className='danger';
    return;
  }
  if (connected) {
    disconnect();
    status('已断开，本机草稿仍保留');return;
  }
  requestConnection(false);
};
function passwordDialog(setup,forPublish=false){
  const original=current;
  const box=modal(setup?'设置发布密码':'输入发布密码');
  box.textContent=setup?'密码用于加密这台设备上的令牌。忘记密码需要重新输入 GitHub 令牌。':
    forPublish?'解锁后请核对文章并确认发布。':'解锁后可同步私有草稿。';
  function field(label){
    const el=document.createElement('input');
    el.type='password';
    el.placeholder=label;
    el.setAttribute('aria-label',label);
    el.autocomplete=setup?'new-password':'current-password';
    box.append(el);
    return el;
  }
  const pass=field(setup?'发布密码（至少 12 位）':'发布密码');
  const repeat=setup && field('再次输入发布密码');
  const hint=document.createElement('span');
  hint.setAttribute('role','alert');
  const submit=document.createElement('button');
  submit.textContent=setup?'保存并锁定':forPublish?'解锁并继续':'解锁';
  box.append(hint,submit);
  pass.focus();
  pass.onkeydown=e=>{if(e.key==='Enter')setup?repeat.focus():submit.click();};
  if(setup)repeat.onkeydown=e=>{if(e.key==='Enter')submit.click();};
  submit.onclick=async()=>{
    if(busy || connecting)return hint.textContent='正在同步，请稍后再试。';
    if(!pass.value || (setup && pass.value.trim().length<12))return hint.textContent=setup?'请使用至少 12 位的密码。':'请输入密码。';
    if(setup && pass.value!==repeat.value)return hint.textContent='两次输入的密码不一致。';
    submit.disabled=$('close').disabled=true;
    try{
      if(setup){
        if(!connected || !credential)return hint.textContent='请重新连接 GitHub。';
        await deviceLogin.save(credential,pass.value);
        protectedLogin=true;
        disconnect();
        status('已设置发布密码，点击发布即可解锁');
        $('modal').close();
        return;
      }
      const record=await deviceLogin.read();
      if(!record?.salt)return hint.textContent='本机授权已变更，请刷新页面。';
      const token=await deviceLogin.load(pass.value,record);
      pass.value='';
      if(!connected || token!==credential){
        credential=token;
        await connect();
        if(!connected)return box.textContent=$('status').textContent;
      }
      if(!forPublish)return $('modal').close();
      if(current!==original)return box.textContent='云端草稿已更新，请核对后重新发布。';
      confirmPublish();
    }catch(e){
      pass.value='';
      pass.focus();
      hint.textContent=!setup && e.name==='OperationError'?'密码不正确，请重试。':'读取或保存授权失败，请检查浏览器存储。';
    }finally{submit.disabled=$('close').disabled=false;}
  };
}
function requestConnection(forPublish){
  const box=modal(forPublish?'发布前连接 GitHub':'连接 GitHub');
  const original=current;
  box.textContent=local?'使用这台 Mac 上的 GitHub 登录连接工作台。':
    '发布需要 Archive 的 Contents 读写权限。如需同步草稿，请同时选择私有仓库 Archive-drafts。默认仅在本页使用令牌。';
  const input=document.createElement('input');
  const remember=document.createElement('input');
  remember.type='checkbox';
  remember.checked=remembered;
  if(!local){
    const link=document.createElement('a');
    link.href='https://github.com/settings/personal-access-tokens';
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.textContent='管理 GitHub 令牌 ↗';
    input.type='password';
    input.autocomplete='off';
    input.placeholder='Fine-grained token';
    input.setAttribute('aria-label','GitHub 令牌');
    const label=document.createElement('label');
    label.className='remember-login';
    label.append(remember,'记住这台设备');
    const note=document.createElement('small');
    note.textContent='仅在私人设备上勾选。保存后可点「GitHub · 已记住」设置发布密码。未设密码时，此浏览器会自动连接并同步草稿。';
    box.append(link,input,label,note);
  }
  const hint=document.createElement('span');
  hint.setAttribute('role','alert');
  const submit=document.createElement('button');
  submit.textContent=forPublish?'连接并继续':'连接';
  box.append(hint,submit);
  submit.onclick=async()=>{
    if(!local&&!input.value.trim()){hint.textContent='请先输入 GitHub 令牌。';input.focus();return;}
    enteringToken=true;
    if(!local)credential=input.value.trim();
    input.value='';
    submit.disabled=$('close').disabled=true;
    hint.textContent='正在连接…';
    try {
      await connect();
      if(connected && !local){
        if(remember.checked)await deviceLogin.save(credential);
        else if(remembered)await deviceLogin.forget();
        protectedLogin=false;
        remembered=remember.checked;
        $('connect').textContent=loginLabel();
      }
    } catch(error){
      box.textContent='已连接，但浏览器未能更新登录存储。请检查浏览器的站点数据设置。';
      option('知道了',()=>{});
      return;
    }
    finally {enteringToken=false;submit.disabled=$('close').disabled=false;}
    if(!connected){hint.textContent='连接失败。'+$('status').textContent;return;}
    if(!forPublish){
      if(draftNotice){
        box.textContent='已读取 Archive。'+draftNotice;
        option('知道了',()=>{});
      }else $('modal').close();
      return;
    }
    if(current!==original){
      box.textContent='已载入更新的云端草稿，请检查内容后再发布。';
      return;
    }
    confirmPublish();
  };
  input.onkeydown=e=>{if(e.key==='Enter')submit.click();};
}
$('modal').oncancel=e=>{if($('close').disabled)e.preventDefault();};
$('modal').onclose=()=>$('options').replaceChildren();
library.onchange=async()=>{
  const type=library.value[0],id=library.value.slice(1);
  library.value='d'+current.id;
  try {
    if(type==='p' && remote.has(id) && !docs.has(id)) {
      const existing=await readDraft(id);
      docs.set(id,existing);
      if(!confirm('云端已有草稿。继续载入公开版本？取消将打开草稿。')) return openDoc(existing);
    } else if(type==='p' && docs.has(id)) {
      if(!confirm('该文章有本地副本。用线上正文替换本地副本？')) return menu();
    }
    const doc=type==='p'?await editPost(articles.get(id)):type==='r'?await readDraft(id):docs.get(id);
    if(type==='p')doc.sha=docs.get(id)?.sha;
    openDoc(doc);await persist(doc);
  }catch(e){fail(e);menu();}
};
$('new').onclick=()=>{
  closeDrawer();
  $('search').value='';
  folded.delete('d');
  if(document.body.dataset.view==='read')view(narrow.matches?'write':'split');
  create();
};
for (const el of [editor,$('title'),$('folder')]) el.oninput=changed;
initWorkspace();
editor.onscroll=()=>preview.scrollTop=editor.scrollTop/Math.max(1,editor.scrollHeight-editor.clientHeight)*(preview.scrollHeight-preview.clientHeight);
$('history').onclick=async()=>{
  if(!draftSync)return status('恢复历史版本需要连接 Archive-drafts');
  const d=current,box=modal('私有版本 · 选择后恢复为草稿');
  box.textContent='正在读取…';
  try {
    const commits=await api(draftsRepo+'/commits?path='+draftPath(d.id));
    box.textContent=commits.length?'':'暂无已同步版本';
    for (const c of commits) option(new Date(c.commit.author.date).toLocaleString()+' · '+c.commit.message,async()=>{
      const old=await readDraft(d.id,c.sha);
      const latest=await readDraft(d.id);
      openDoc({...old,sha:latest.sha,base:d.base||latest.base});
      changed();
    });
  }catch(e){box.textContent=e.message;}
};
$('export').onclick=()=>{
  const link=document.createElement('a');
  let text=current.legacy?current.body:'# '+current.title+'\n\n'+current.body;
  for (const [path,data] of Object.entries(current.images)) text=text.replaceAll(path,data);
  link.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
  link.download=(current.title||'draft')+(current.legacy?'.html':'.md');
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
};
function insert(file) {
  if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type))return status('请选择 PNG、JPEG、WebP 或 GIF');
  const d=current,reader=new FileReader();
  reader.onload=()=>{
    if (current!==d) return;
    const path='images/studio/'+crypto.randomUUID()+'.'+file.type.split('/')[1];
    d.images[path]=reader.result;
    editor.setRangeText(d.legacy?'<figure><img src="'+path+'" alt=""></figure>':'![图片]('+path+')',editor.selectionStart,editor.selectionEnd,'end');
    changed();
  };
  reader.readAsDataURL(file);
}
$('image').onclick=()=>$('file').click();
$('file').onchange=e=>{insert(e.target.files[0]);e.target.value='';};
for(const name of ['paste','drop']) editor.addEventListener(name,e=>{
  const file=(e.clipboardData||e.dataTransfer).files[0];
  if(file){e.preventDefault();insert(file);}
});
editor.ondragover=e=>e.preventDefault();
$('publish').onclick=()=>{
  if(!current || connecting || restoring){
    modal('正在连接').textContent='正在载入文稿，请稍后再试。';
    return;
  }
  if(protectedLogin)return passwordDialog(false,true);
  if(!connected)return requestConnection(true);
  confirmPublish();
};
function confirmPublish(){
  const d=current;
  const box=modal(articles.has(d.id)?'更新已发布文章？':'发布到公开网站？');
  box.textContent='《'+d.title+'》的正文、源码及引用图片将公开。GitHub Pages 构建完成后生效。';
  if(draftNotice){
    const note=document.createElement('small');
    note.textContent=draftNotice;
    box.append(note);
  }
  option('确认发布',async()=>{
    if (busy)throw Error('正在同步，请稍后再发布');
    busy=true;clearTimeout(timer);
    try {
      $('close').disabled=true;
      box.firstChild.textContent='正在提交…';
      const result=await publish(structuredClone(d));
      articles=posts(result.html);
      d.base=(await editPost(articles.get(d.id))).base;
      d.dirty=true;
      await persist(d);menu();
      $('publish').textContent='更新发布';
      $('result').href='https://github.com/Crucifixion-Fxl/Archive/commit/'+result.sha;
      $('result').textContent='已提交 · 查看构建';
    } catch(e) {
      if([401,403,404,429].includes(e.status)){
        status('发布失败，草稿已保留');
        $('caption').textContent='发布失败';
        box.textContent=e.message+' 稿件已保留。';
        if(!local && !e.limited){
          const link=document.createElement('a');
          link.href='https://github.com/settings/personal-access-tokens';
          link.target='_blank';
          link.rel='noopener noreferrer';
          link.textContent='检查 GitHub 令牌权限 ↗';
          box.append(link);
          option('更换令牌并继续',()=>{
            disconnect();
            requestConnection(true);
          });
        }
        option('关闭',()=>{});
        return;
      }
      throw e;
    } finally {$('close').disabled=false;busy=false;timer=setTimeout(sync,500);}
  });
};
async function restoreLogin(){
  if(local || connecting || restoring || connected)return;
  restoring=true;
  try {
    const record=await deviceLogin.read();
    if(record?.salt){
      protectedLogin=remembered=true;
      $('connect').textContent=loginLabel();
      return;
    }
    credential=await deviceLogin.load(undefined,record);
    if(!credential)return;
    remembered=true;
    $('connect').textContent='GitHub · 已记住';
    status('正在恢复 GitHub 连接…');
    await connect();
    if(!connected && remembered)$('connect').textContent='GitHub · 重试连接';
  } catch {
    status('未能读取本机登录信息，请手动连接 GitHub');
  } finally {restoring=false;}
}
async function start() {
  const open=indexedDB.open('archive-writing',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('drafts',{keyPath:'id'});
  db=await request(open);
  for(const doc of await request(db.transaction('drafts').objectStore('drafts').getAll()))docs.set(doc.id,doc);
  const last=docs.get(localStorage.getItem('last-writing'));
  if(last)openDoc(last);else create();
  articles=posts(await (await fetch('../archive.html',{cache:'no-store'})).text());
  menu();
  if(local)await connect();
  else await restoreLogin();
  window.addEventListener('online',()=>connected?sync():restoreLogin());
}
start().catch(e=>{if(!current)create();fail(e);});

$('delete-draft').onclick=()=>confirmRemoval('d'+current.id);
$('delete-post').onclick=()=>confirmRemoval('p'+current.id);

async function discardDraft(id,sha) {
  if(sha){
    await api(draftsRepo+'/contents/'+draftPath(id),'DELETE',{sha,message:'Delete draft '+id});
    remote.delete(id);
    remoteVersions.delete(id);
  }
  if(docs.has(id)){
    const tx=db.transaction('drafts','readwrite');
    tx.objectStore('drafts').delete(id);
    await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
    docs.delete(id);
  }
  if(current.id===id){
    const next=docs.values().next().value;
    if(next)openDoc(next);else create();
  }else menu();
  status(sha?'草稿已从私有仓库和本机移除':'已删除本机草稿');
}

async function unpublish(post) {
  const result=await removeArticle(post);
  articles=posts(result.html);
  const copy=docs.get(post.id);
  if(copy){
    delete copy.base;
    if(copy.sha)copy.dirty=true;
    await persist(copy);
  }
  if(current.id===post.id)$('publish').textContent='发布';
  menu();
  status('已提交删除，网站将在部署完成后更新');
  $('result').href='https://github.com/Crucifixion-Fxl/Archive/commit/'+result.sha;
  $('result').textContent='查看提交';
}

function confirmRemoval(value){
  const id=value.slice(1),published=value[0]==='p';
  const post=articles.get(id), draft=docs.get(id);
  const sha=draft?.sha||remoteVersions.get(id);
  const name=published?post.title:draft?.title||remote.get(id)||'未命名草稿';
  const title=published?'删除已发布文章':sha?'删除同步草稿':'删除本机草稿';
  const box=modal(title+'？');
  box.textContent='《'+name+'》';
  if(busy||connecting){
    box.append(' 正在同步，请完成后重试。');
    option('知道了',()=>{});
    return;
  }
  if(published?!connected:((sha||value[0]==='r')&&!draftSync)){
    box.append(' 请先连接 GitHub，再确认删除。');
    option('知道了',()=>{});
    return;
  }
  const scope=published
    ?'将移除公开网站的文章列表项和正文，原链接将失效。保留已有草稿、图片文件和 Git 历史。'
    :sha?'将删除此浏览器和私有仓库中的草稿。已发布文章、其他设备的本地副本和 Git 历史保留。'
    :'仅删除此浏览器的草稿，无法撤销。不会影响已发布文章或云端副本。';
  box.append(' '+scope);
  option('取消',()=>{});
  option('确认'+title,async()=>{
    if(busy||connecting||(!published && (draft?.sha||remoteVersions.get(id))!==sha))
      throw Error('同步状态已变化，请重新确认删除');
    busy=true;
    clearTimeout(timer);
    $('close').disabled=true;
    box.querySelectorAll('button').forEach(b=>b.disabled=true);
    try {
      if(published)await unpublish(post);
      else await discardDraft(id,sha);
      $('search').value='';
      renderTree();
      closeDrawer();
    } catch(error) {
      closeDrawer();
      throw error;
    } finally {
      busy=false;
      $('close').disabled=false;
      if(connected)timer=setTimeout(sync,500);
    }
  }).className='danger';
}
