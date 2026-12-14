import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,stat,utimes,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {backupKey,encryptArchive,decryptArchive,createBackup,recoverBackup,remoteSettings} from '../src/backup.js';
import {retentionPolicy} from '../src/retention.js';

test('Retention requires explicit enablement, approved policy and valid periods',()=>{
 assert.equal(retentionPolicy({}).enabled,false);
 assert.throws(()=>retentionPolicy({RETENTION_ENABLED:'true'}));
 assert.throws(()=>retentionPolicy({RETENTION_ENQUIRY_DAYS:'-1'}));
 assert.throws(()=>retentionPolicy({RETENTION_ENQUIRY_DAYS:'12.5'}));
 assert.equal(retentionPolicy({RETENTION_ENQUIRY_DAYS:'180'}).enabled,false);
 assert.equal(retentionPolicy({RETENTION_ENABLED:'true',RETENTION_POLICY_VERSION:'approved-v1',RETENTION_APPLICATION_DAYS:'365'}).application,365);
});
test('Encryption rejects incorrect keys and tampered archives',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'kemsor-crypto-'));
 try{
  const key=randomBytes(32),plain=path.join(root,'plain'),encrypted=path.join(root,'encrypted'),restored=path.join(root,'restored');
  await writeFile(plain,'synthetic backup content');
  await encryptArchive(plain,encrypted,key);
  assert.equal((await stat(encrypted)).mode&0o777,0o600);
  await decryptArchive(encrypted,restored,key);
  assert.equal(await readFile(restored,'utf8'),'synthetic backup content');
  await assert.rejects(decryptArchive(encrypted,path.join(root,'wrong'),randomBytes(32)));
  const data=await readFile(encrypted);data[25]^=1;await writeFile(encrypted,data);
  await assert.rejects(decryptArchive(encrypted,path.join(root,'tampered'),key));
  await assert.rejects(stat(path.join(root,'tampered')));
  assert.throws(()=>backupKey('not-a-backup-key'));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('SSH destination validation rejects shell injection and unsafe paths',()=>{
 assert.equal(remoteSettings({}),null);
 for(const dir of ['/','/backups/../secrets',"/backups';echo hacked"]){assert.throws(()=>remoteSettings({BACKUP_REMOTE_HOST:'owner@storage.example',BACKUP_REMOTE_DIR:dir}));}
 assert.throws(()=>remoteSettings({BACKUP_REMOTE_HOST:'-oProxyCommand=bad',BACKUP_REMOTE_DIR:'/backups'}));
 assert.equal(remoteSettings({BACKUP_REMOTE_HOST:'owner@storage.example',BACKUP_REMOTE_DIR:'/backups/kemsor/'}).directory,'/backups/kemsor');
});
test('Application backup recovers database and private files, excludes secrets and preserves minimum retention',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'kemsor-backup-test-'));
 try {
  await mkdir(path.join(root,'backend/src'),{recursive:true});await mkdir(path.join(root,'backend/storage/uploads'),{recursive:true});
  await writeFile(path.join(root,'backend/src/example.js'),'// synthetic source');
  await writeFile(path.join(root,'backend/storage/uploads/private.pdf'),'synthetic private file');
  await writeFile(path.join(root,'backend/.env'),'DO_NOT_BACK_UP=this-secret');
  const dump=path.join(root,'dump');
  await writeFile(dump,'#!/bin/sh\nprintf "CREATE TABLE synthetic (id INT);\\n"\n',{mode:0o700});
  const env={DB_NAME:'synthetic',DB_USER:'test',DB_PASSWORD:'synthetic-secret',BACKUP_DIR:path.join(root,'archives'),BACKUP_ENCRYPTION_KEY:randomBytes(32).toString('base64'),MYSQLDUMP_BIN:dump};
  const db={execute:async()=>[[{table:'synthetic'}]]};
  const old=path.join(env.BACKUP_DIR,'kemsor-application-old.ksb');await mkdir(env.BACKUP_DIR);await writeFile(old,'old');const date=new Date(Date.now()-31*86400000);await utimes(old,date,date);
  const recent=path.join(env.BACKUP_DIR,'kemsor-application-recent.ksb');await writeFile(recent,'recent');
  await assert.rejects(createBackup(db,{root,kind:'application',env:{...env,BACKUP_RETENTION_DAYS:'10'}}));
  const result=await createBackup(db,{root,kind:'application',env});
  assert.equal(result.offsite,false);assert.equal(result.pruned,1);
  await assert.rejects(stat(old));await stat(recent);
  const output=path.join(root,'restored');
  const manifest=await recoverBackup(path.join(env.BACKUP_DIR,result.archive),output,{env});
  assert.equal(manifest.kind,'application');assert.deepEqual(manifest.tables,['synthetic']);
  assert.equal(await readFile(path.join(output,'backend/storage/uploads/private.pdf'),'utf8'),'synthetic private file');
  await assert.rejects(stat(path.join(output,'backend/.env')));
  await assert.rejects(recoverBackup(path.join(env.BACKUP_DIR,result.archive),output,{env}));
  await symlink('/etc',path.join(root,'backend/src/unsafe'));
  await assert.rejects(createBackup(db,{root,kind:'application',env}));
 }finally{await rm(root,{recursive:true,force:true});}
});

test('Housekeeping removes abandoned private backup work while preserving recent work',async()=>{
 const {cleanupBackupWork}=await import('../src/backup.js');
 const root=await mkdtemp(path.join(tmpdir(),'kemsor-stale-work-'));
 try {
  const old=path.join(root,'.work-old001'),recent=path.join(root,'.work-new001');
  await mkdir(old);await writeFile(path.join(old,'database.sql'),'synthetic private dump');await mkdir(recent);
  const time=new Date(Date.now()-2*86400000);await utimes(old,time,time);
  assert.equal((await cleanupBackupWork({BACKUP_DIR:root})).cleaned,1);
  await assert.rejects(stat(old));await stat(recent);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('Database clients use the configured Unix socket even when DB_HOST is an IP',async()=>{
 const {databaseOptions}=await import('../src/backup.js');
 const work=await mkdtemp(path.join(tmpdir(),'kemsor-socket-'));
 try{
  const filename=await databaseOptions(work,{DB_NAME:'demo',DB_HOST:'127.0.0.1',DB_SOCKET:'/tmp/example.sock'});
  const config=await readFile(filename,'utf8');
  assert.match(config,/host="localhost"/);
  assert.match(config,/protocol=SOCKET\nsocket="\/tmp\/example.sock"/);
  assert.equal((await stat(filename)).mode&0o077,0);
 }finally{await rm(work,{recursive:true,force:true});}
});

test('Restoring private references rejects missing, empty or linked files without exposing filenames',async()=>{
 const {checkPrivateFiles}=await import('../src/backup-coverage.js');
 const root=await mkdtemp(path.join(tmpdir(),'kemsor-coverage-'));
 const folder=path.join(root,'backend/storage');
 const refs={career_applications:'resume.pdf',cms_enquiries:'enquiry.pdf',production_projects:'project.pdf',filmdesk_submissions:'submission.pdf'};
 const tables=[...Object.keys(refs),'casting_applications'];
 const db={execute:async query=>{
  const table=query.match(/FROM (\w+)/)[1];
  return [table==='casting_applications'?[{total:2}]:[{filename:refs[table]}]];
 }};
 const check=()=>checkPrivateFiles(db,root,tables);
 try{
  for(const name of ['career-resumes','uploads'])await mkdir(path.join(folder,name),{recursive:true});
  for(const [table,name] of Object.entries(refs))await writeFile(path.join(folder,table==='career_applications'?'career-resumes':'uploads',name),'synthetic');
  assert.deepEqual(await check(),{resumes:1,enquiryAttachments:1,projectScripts:1,submittedScripts:1,castingApplications:2});
  const file=path.join(folder,'uploads',refs.filmdesk_submissions);
  await writeFile(file,'');
  await assert.rejects(check(),/^Error: Missing or empty private file for submittedScripts$/);
  await rm(file);
  await assert.rejects(check(),/Missing or empty private file/);
  await symlink(path.join(folder,'uploads','project.pdf'),file);
  await assert.rejects(check(),/Missing or empty private file/);
  refs.filmdesk_submissions='../other.pdf';
  await assert.rejects(check(),/Invalid private file reference/);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('Off-site transfer only succeeds when the remote checksum matches',async()=>{
 const {copyOffsite,sha256}=await import('../src/backup.js');
 const root=await mkdtemp(path.join(tmpdir(),'kemsor-transfer-'));
 try{
  const file=path.join(root,'synthetic.ksb'),ssh=path.join(root,'ssh'),scp=path.join(root,'scp');
  await writeFile(file,'test data');
  await writeFile(scp,'#!/bin/sh\nexit 0\n',{mode:0o700});
  await writeFile(ssh,'#!/bin/sh\necho mismatched\n',{mode:0o700});
  const env={BACKUP_REMOTE_HOST:'storage.example',BACKUP_REMOTE_DIR:'/private/test',SSH_BIN:ssh,SCP_BIN:scp};
  await assert.rejects(copyOffsite(file,env),/checksum mismatch/);
  await writeFile(ssh,'#!/bin/sh\necho '+await sha256(file)+'\n');
  assert.equal(await copyOffsite(file,env),true);
 }finally{await rm(root,{recursive:true,force:true});}
});

test('Backup history separates worker settings, failures and previously verified copies',async()=>{
 const {backupStatus}=await import('../src/backup-coverage.js');
 const db={execute:async()=>[[
  {job:'backup-application',status:'failed'},
  {job:'recovery-drill',status:'success',finished_at:'2026-12-09',summary:{kind:'database'}},
  {job:'backup-application',status:'success',finished_at:'2026-12-08',summary:'{"offsite":true,"coverage":{"resumes":3}}'},
 ]]};
 const status=await backupStatus(db,{BACKUP_ENABLED:'true',OPERATIONS_ENABLED:'false'});
 assert.equal(status.workerEnabled,false);
 assert.equal(status.offsiteConfigured,false);
 assert.equal(status.jobs[0].latest,'no record');
 assert.equal(status.jobs[1].latest,'failed');
 assert.equal(status.jobs[1].lastSuccess,'2026-12-08');
 assert.equal(status.jobs[1].offsite,true);
 assert.equal(status.jobs[1].coverage.resumes,3);
 assert.equal(status.jobs[2].kind,'database');
});
