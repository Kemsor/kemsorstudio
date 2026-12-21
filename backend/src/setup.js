import {importMedia} from './media-files.js';
import contactDefaults from '../../shared/studio-contact.json' with {type:'json'};
import {seedManagedContent} from './managed-content.js';
import {importLegacyMemberPortraits} from './member-portraits.js';
import {executeMigration} from './run-migration.js';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { createPool, rows } from './db.js';
import { hashPassword } from './security.js';
const useMigrationCredentials=process.env.USE_MIGRATION_CREDENTIALS==='true';
const db=createPool({
  user:useMigrationCredentials ? process.env.DB_MIGRATION_USER : process.env.DB_USER,
  password:useMigrationCredentials ? process.env.DB_MIGRATION_PASSWORD : process.env.DB_PASSWORD
});
try{
  await rows(db,'CREATE TABLE IF NOT EXISTS cms_migrations (name VARCHAR(190) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)');
  for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>/^\d.*\.sql$/.test(n)).sort()){
    if((await rows(db,'SELECT name FROM cms_migrations WHERE name=?',[name])).length)continue;
    const sql=await readFile(new URL(`../migrations/${name}`,import.meta.url),'utf8');
    await executeMigration(db,sql);
    await rows(db,'INSERT INTO cms_migrations(name) VALUES(?)',[name]);console.log(`Applied ${name}`);
  }
  const media=await importMedia(db);
  console.log('Admin media migration',media);
  const [storage]=await rows(db,`SELECT
    (SELECT COUNT(*) FROM career_applications WHERE resume_filename IS NOT NULL) +
    (SELECT COUNT(*) FROM cms_enquiries WHERE attachment_filename IS NOT NULL) +
    (SELECT COUNT(*) FROM production_projects WHERE script_filename IS NOT NULL) +
    (SELECT COUNT(*) FROM filmdesk_submissions WHERE script_filename IS NOT NULL) AS privateFiles,
    (SELECT COUNT(*) FROM cms_media WHERE private_epk=1) AS privatePressKits`);
  console.log('Upload references for deployment checks',storage);
  const portraits=await importLegacyMemberPortraits(db);
  if(portraits.imported||portraits.unavailable)console.log(`Member portraits: ${portraits.imported} imported, ${portraits.unavailable} legacy files unavailable.`);
  await seedManagedContent(db);
  let admin=(await rows(db,'SELECT id FROM cms_users WHERE role="admin" LIMIT 1'))[0];
  if(!admin){
    const password=randomBytes(18).toString('base64url');
    const result=await rows(db,'INSERT INTO cms_users(name,email,password_hash,role,is_default_admin) VALUES(?,?,?,?,TRUE)',['Kemsor Administrator','admin@kemsor.local',await hashPassword(password),'admin']);admin={id:result.insertId};
    await mkdir(new URL('../storage/',import.meta.url),{recursive:true});
    await writeFile(new URL('../storage/local-admin.txt',import.meta.url),`Local Kemsor CMS\nhttp://127.0.0.1:8100/admin\nEmail: admin@kemsor.local\nPassword: ${password}\n\nChange the password from the CMS after signing in. This file is ignored by Git.\n`,{mode:0o600});console.log('Local admin created. Credentials: backend/storage/local-admin.txt');
  }
  const entries=[];
  entries.push({type:'home',title:'Cinematic production.',slug:'home-hero',summary:'Creative vision. From idea to screen.',body:'',metadata:{}});
  for(const e of entries){
    if(process.env.NODE_ENV==='production'&&/^(sample-|test-)/.test(e.slug))continue;
    await rows(db,'INSERT IGNORE INTO cms_entries(type,title,slug,summary,body,metadata,status,published_at,created_by,updated_by) VALUES(?,?,?,?,?,?,"published",UTC_TIMESTAMP(),?,?)',[e.type,e.title,e.slug,e.summary,e.body,JSON.stringify(e.metadata),admin.id,admin.id]);
  }
  const config={contact_email:contactDefaults.email,contact_phone:contactDefaults.mobile,contact_landline:contactDefaults.landline,contact_whatsapp:contactDefaults.whatsapp,contact_website:contactDefaults.website,contact_address:contactDefaults.address,contact_note:'',map_location:contactDefaults.address,map_caption:'Nathanpur, Dehradun 248001',footer_kicker:'THE NEXT GREAT STORY',footer_title:'Let’s make',footer_accent:'a scene.',footer_description:'For production enquiries and collaborations,\nget in touch with the studio.',footer_cta_label:'Talk to the studio',footer_copyright:'Kemsor Studios',footer_social_label:'Follow the frame',facebook:'https://www.facebook.com/kemsorstudio',instagram:'https://www.instagram.com/kemsorstudio/',youtube:'',linkedin:'',enquiries_enabled:false,attachments_enabled:false,privacy_notice:'',consent_version:''};
  for(const [name,value]of Object.entries(config))await rows(db,'INSERT IGNORE INTO cms_settings(name,value) VALUES(?,?)',[name,JSON.stringify(value)]);
  await rows(db,'DELETE FROM cms_sessions WHERE expires_at<UTC_TIMESTAMP()');await rows(db,'DELETE FROM cms_rate_limits WHERE expires_at<UTC_TIMESTAMP()');
  console.log('Phase 1 database and seed content are ready. Existing content was preserved.');
}finally{await db.end();}
