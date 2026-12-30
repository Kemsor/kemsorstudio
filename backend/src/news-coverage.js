import {Router} from 'express';
import {audit,rows} from './db.js';
import {canEdit} from './security.js';
import {articlePreview,articleUrl} from './article-preview.js';

const path='/admin/news-coverage';
const fields='id,title,url,publisher,summary,banner IS NOT NULL AS has_banner,revision,published_at,original_date';
function check(ok,message,status=422){
 if(!ok)throw Object.assign(new Error(message),{status});
}

export function newsCoverageRouter(db,preview=articlePreview){
 const router=Router();
 router.get('/api/news-coverage',async(req,res)=>{
  const limit=Number(req.query.limit??6),offset=Number(req.query.offset??0);
  check(Number.isInteger(limit)&&limit>0&&limit<=60&&Number.isSafeInteger(offset)&&offset>=0,'Invalid page.');
  const articles=await rows(db,`SELECT ${fields} FROM news_coverage WHERE published_at IS NOT NULL
   ORDER BY original_date DESC,id DESC LIMIT ${limit+1} OFFSET ${offset}`);
  res.json({articles:articles.slice(0,limit),hasMore:articles.length>limit});
 });
 router.use(path,(req,_res,next)=>{
  check(canEdit(req.user),'Publishing access required.',403);
  next();
 });
 router.get(['/api/news-coverage/:id/banner',path+'/:id/banner'],async(req,res)=>{
  check(/^[1-9]\d{0,9}$/.test(req.params.id),'Image not found.',404);
  const publicImage=req.path.startsWith('/api/');
  const [image]=await rows(db,`SELECT banner FROM news_coverage WHERE id=? ${publicImage?'AND published_at IS NOT NULL':''}`,[req.params.id]);
  check(image?.banner,'Image not found.',404);
  res.set('Cache-Control',publicImage?'public, max-age=3600':'private, no-store').type('image/webp').send(image.banner);
 });
 router.get(path,async(req,res)=>{
  const articles=await rows(db,`SELECT ${fields} FROM news_coverage ORDER BY original_date DESC,id DESC`);
  const item=articles.find(article=>String(article.id)===req.query.edit);
  check(!req.query.edit||item,'Article not found.',404);
  res.render('news-coverage',{articles,item});
 });
 router.post([path+'/save',path+'/:id/delete'],async(req,res)=>{
  const {revision}=req.body;
  const id=req.params.id||req.body.id;
  const action=req.params.id?'delete':req.body.action;
  check(['draft','publish','publish_saved','delete','unpublish'].includes(action),'Choose an action.');
  const editing=action==='draft'||action==='publish';
  check((editing&&!id)||/^[1-9]\d{0,9}$/.test(id),'Article not found.',404);
  if(action==='delete'){
   check(req.user.role==='admin','Administrator access required.',403);
   check(req.body.confirm==='delete','Confirm permanent deletion.');
  }
  let title,url,metadata;
  if(editing){
   title=typeof req.body.title==='string'?req.body.title.trim():'';
   check(title.length<=240,'Enter a title of up to 240 characters.');
   try{url=articleUrl(req.body.url);}catch{check(false,'Enter a complete HTTPS article URL.');}
   try{metadata=await preview(url);}catch{check(false,'Could not read this article. Check that the HTTPS link is public and allows previews.');}
   if(!title)title=Array.from(metadata.title||metadata.publisher||url.hostname).slice(0,240).join('');
  }
  const connection=await db.getConnection();
  try{
   await connection.beginTransaction();
   let key=id,previous;
   if(id){
    [previous]=await rows(connection,'SELECT revision,title FROM news_coverage WHERE id=? FOR UPDATE',[id]);
    check(previous,'Article not found.',404);
    check(Number(revision)===previous.revision,'This article changed. Reload before saving.',409);
   }
   if(action==='delete')await rows(connection,'DELETE FROM news_coverage WHERE id=?',[id]);
   else if(action==='publish_saved')await rows(connection,'UPDATE news_coverage SET published_at=UTC_TIMESTAMP(),revision=revision+1 WHERE id=?',[id]);
   else if(action==='unpublish')await rows(connection,'UPDATE news_coverage SET published_at=NULL,revision=revision+1 WHERE id=?',[id]);
   else{
    const values=[title,url.href,url.href,metadata.publisher,metadata.summary,metadata.banner,metadata.originalDate||null,action==='publish'];
    if(id)await rows(connection,`UPDATE news_coverage SET title=?,url=?,url_hash=UNHEX(SHA2(?,256)),publisher=?,summary=?,banner=?,original_date=?,
     published_at=IF(?,COALESCE(published_at,UTC_TIMESTAMP()),NULL),revision=revision+1 WHERE id=?`,[...values,id]);
    else key=(await rows(connection,`INSERT INTO news_coverage(title,url,url_hash,publisher,summary,banner,original_date,published_at)
     VALUES(?,?,UNHEX(SHA2(?,256)),?,?,?,?,IF(?,UTC_TIMESTAMP(),NULL))`,values)).insertId;
   }
   await audit(connection,req.user,action,'news_coverage',key,{title:title||previous.title});
   await connection.commit();
  }catch(error){
   await connection.rollback();
   check(error.code!=='ER_DUP_ENTRY','This article URL is already saved.',409);
   throw error;
  }finally{connection.release();}
  res.redirect(303,path+'?saved=1');
 });
 return router;
}
