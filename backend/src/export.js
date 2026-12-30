import { mkdir, writeFile } from 'node:fs/promises';
import { createPool, rows } from './db.js';
const db=createPool();
try{
 const data={format:'kemsor-phase-one',version:1,exported_at:new Date().toISOString(),tables:{}};
 for(const table of ['cms_users','cms_entries','studio_awards','news_coverage','cms_media','cms_gallery_items','cms_settings','cms_enquiries','cms_enquiry_notes','cms_audit','cms_notification_reads','talent_accounts','talent_shortlists','talent_enquiries','production_projects','filmdesk_submissions','production_people','production_epk_grants','casting_calls','casting_application_settings','casting_applications','casting_application_events','cms_enquiry_history','cms_kpi_settings','cms_kpi_inputs','cms_kpi_actions','cms_kpi_reports'])data.tables[table]=await rows(db,`SELECT * FROM ${table}`);
 await mkdir(new URL('../storage/exports/',import.meta.url),{recursive:true});
 const filename=`kemsor-${Date.now()}.json`;
 await writeFile(new URL(`../storage/exports/${filename}`,import.meta.url),JSON.stringify(data,null,2),{mode:0o600});
 console.log(`Export saved to backend/storage/exports/${filename}. Copy storage/uploads separately for media and attachments.`);
}finally{await db.end();}
