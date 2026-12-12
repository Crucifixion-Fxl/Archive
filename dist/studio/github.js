const local = location.host === '127.0.0.1:43871';
let credential = '';
const draftsRepo = 'Archive-drafts';
function encode(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.slice(i,i+8192));
  return btoa(binary);
}
function decode(data) {
  return new TextDecoder().decode(Uint8Array.from(atob(data), x => x.charCodeAt(0)));
}
async function api(path, method='GET', body) {
  const base = local ? '/api/' : 'https://api.github.com/repos/Crucifixion-Fxl/';
  const token = credential;
  const headers = local ? {'X-Studio':'1'} : {Authorization:'Bearer '+token};
  const res = await fetch(base+path,{method,headers,body:JSON.stringify(body),cache:'no-store',redirect:'error'});
  const value = await res.json();
  if (!res.ok) {
    const repo = path.split('/')[0];
    const operation = method==='GET'?'读取':'写入';
    const limited = res.status===429 || (res.status===403 && (
      res.headers.get('x-ratelimit-remaining')==='0' ||
      res.headers.has('retry-after') || /rate limit/i.test(value.message)));
    let reason = '';
    if(limited) {
      const seconds=Number(res.headers.get('retry-after'));
      reason=seconds>0 ? '请在 '+seconds+' 秒后再试。' : 'GitHub 暂时限制了请求，请稍后再试。';
    } else if(res.status===401) {
      if(!local && token && token===credential) {
        disconnect();
        if(remembered) {
          try {
            if(!enteringToken) {
              await deviceLogin.forgetActive();
              protectedLogin=remembered=false;
              $('connect').textContent='连接 GitHub';
            }
          } catch {
            reason='无法清除本机登录信息，请检查站点数据设置。';
          }
        }
      }
      reason+='令牌无效或已过期，请重新连接 GitHub。';
    } else if(res.status===404 || res.status===403) {
      reason='请检查 Resource owner 为 Crucifixion-Fxl，Repository access 已选中 '+repo+'，Repository permissions → Contents 为 Read and write。';
    }
    const detail = value.message || res.statusText;
    const message = operation+' '+path.split('?')[0]+' 失败（'+res.status+'）。'+detail+'。'+reason;
    throw Object.assign(new Error(message),{status:res.status,repo,limited});
  }
  return value;
}
const draftPath = id => 'drafts/'+id+'.json';
async function readDraft(id,ref) {
  const file = await api(draftsRepo+'/contents/'+draftPath(id)+(ref?'?ref='+ref:''));
  // GitHub omits inline content above 1 MiB. Read the exact revision by blob id.
  const blob = file.content ? file : await api(draftsRepo+'/git/blobs/'+file.sha);
  return {...JSON.parse(decode(blob.content)),sha:file.sha};
}
async function saveDraft(doc) {
  const {sha,...data} = doc;
  if (!(await api(draftsRepo)).private) throw Error('草稿仓库非私有，已停止同步');
  const content = encode(JSON.stringify(data));
  if (content.length>11500000) throw Error('已保存本机，云同步每篇约支持 6 MB 图片，请压缩图片');
  const response = await api(draftsRepo+'/contents/'+draftPath(doc.id),'PUT',
    {content,sha,message:'Save '+doc.title.slice(0,60)});
  return response.content.sha;
}
// The new tree and its images become public together. A competing push rejects the ref update.
async function publish(doc) {
  return changeArchive('Publish '+doc.title, html=>compose(html,doc), doc.images);
}
async function removeArticle(post) {
  return changeArchive('Remove '+post.title, html=>{
    const saved=posts(html).get(post.id);
    if(!saved || saved.entry!==post.entry || saved.block!==post.block)
      throw Error('线上文章已变化，已停止删除。请重新连接后确认版本。');
    const next=html.replace(saved.entry,'').replace(saved.block,'');
    if(posts(next).has(post.id))throw Error('文章标识重复，已停止删除');
    return next;
  });
}
async function changeArchive(message, transform, images={}) {
  const head = (await api('Archive/git/ref/heads/main')).object.sha;
  const file = await api('Archive/contents/dist/archive.html?ref='+head);
  const html = decode(file.content);
  const next = await transform(html);
  const tree = [{path:'dist/archive.html',mode:'100644',type:'blob',content:next}];
  for (const [path,data] of Object.entries(images)) {
    if (!next.includes('src="'+path+'"')) continue;
    if (!/^images\/studio\/[a-f0-9-]+\.(png|webp|jpeg|gif)$/.test(path)) throw Error('图片路径错误');
    const blob = await api('Archive/git/blobs','POST',{content:data.split(',')[1],encoding:'base64'});
    tree.push({path:'dist/'+path,mode:'100644',type:'blob',sha:blob.sha});
  }
  const root = await api('Archive/git/trees','POST',{base_tree:head,tree});
  const commit = await api('Archive/git/commits','POST',{message,tree:root.sha,parents:[head]});
  await api('Archive/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
  return {html:next,sha:commit.sha};
}
