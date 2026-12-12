import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import request from 'supertest';
import {readFile,readdir} from 'node:fs/promises';
import departments from '../../shared/professional-roles.json' with {type:'json'};
import {createApp} from '../src/app.js';
import {rows} from '../src/db.js';
import {hashPassword} from '../src/security.js';
import {newSecret,sealSecret,totp} from '../src/mfa.js';
let connection,db,app,admin,adminCsrf,ipIndex=1;
const database=`kemsor_registration_test_${process.pid}`;
const options={host:process.env.DB_HOST||'127.0.0.1',socketPath:process.env.DB_SOCKET||undefined,user:process.env.DB_MIGRATION_USER||'root',password:process.env.DB_MIGRATION_PASSWORD||'',timezone:'Z',dateStrings:true};
const password='Registration-test-password-2026!';
function client(){const agent=request.agent(app),ip=`192.0.2.${ipIndex++}`;return {agent,ip};}
async function post(client,path,body){const csrf=await client.agent.get('/api/csrf').set('X-Forwarded-For',client.ip);return client.agent.post(path).set('X-Forwarded-For',client.ip).set('X-CSRF-Token',csrf.body.token).send(body);}
const body=(email,extra={})=>({name:'Registration test member',email,password,role:'artist',contact_phone:'+919876543210',adult:true,consent:true,...extra});
const verificationToken=mail=>mail.body.match(/#verify=([a-f0-9]{64})/)[1];
async function verificationMail(email){
 const [mail]=await rows(db,'SELECT * FROM cms_email_outbox WHERE recipient=? AND receipt_key LIKE "TALENT-VERIFY-%" ORDER BY id DESC LIMIT 1',[email]);
 return mail;
}
async function confirmAndSignIn(account,email){
 const mail=await verificationMail(email);
 await post(account,'/api/talent/verify-email',{token:verificationToken(mail)}).then(res=>assert.equal(res.status,200));
 assert.equal((await account.agent.get('/api/talent/session')).body.user,null);
 await post(account,'/api/talent/login',{email,password}).then(res=>assert.equal(res.status,200));
}
before(async()=>{
 connection=await mysql.createConnection(options);await connection.query(`CREATE DATABASE \`${database}\``);db=mysql.createPool({...options,database});
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(v=>/^\d.*\.sql$/.test(v)).sort()){
  const sql=await readFile(new URL(`../migrations/${name}`,import.meta.url),'utf8');for(const statement of sql.split(';').map(v=>v.trim()).filter(Boolean))await db.query(statement);
 }
 // Distinct test clients exercise the real per-IP limiter without changing production settings.
 app=createApp(db,{cookieName:'registration.test',dummyHash:await hashPassword('dummy-registration-password')});app.set('trust proxy','loopback');
 const secret=newSecret();await rows(db,'INSERT INTO cms_users(name,email,password_hash,role,mfa_secret) VALUES(?,?,?,?,?)',['Registration admin','registration-admin@example.test',await hashPassword(password),'admin',sealSecret(secret)]);
 admin=request.agent(app);const token=(await admin.get('/api/csrf')).body.token;await admin.post('/admin/login').type('form').send({_csrf:token,email:'registration-admin@example.test',password}).expect(302);
 adminCsrf=(await admin.get('/api/csrf')).body.token;
});
after(async()=>{await db?.end();if(connection){assert.match(database,/^kemsor_registration_test_\d+$/);await connection.query(`DROP DATABASE IF EXISTS \`${database}\``);await connection.end();}});
test('Artists can register, edit their profile, log out/in and appear only after consent and admin approval',async()=>{
 const account=client();await post(account,'/api/talent/register',body('ARTIST-REGISTRATION@example.test')).then(res=>assert.equal(res.status,201));
 const email='artist-registration@example.test';
 assert.equal((await account.agent.get('/api/talent/session')).body.user,null);
 const [unverified]=await rows(db,'SELECT id FROM talent_accounts WHERE email=?',[email]);
 await admin.post(`/admin/talent/${unverified.id}`).type('form').send({_csrf:adminCsrf,status:'approved',contact_checked:'on'}).expect(422).expect(/must confirm their email/);
 await account.agent.get('/api/talent/workspace').expect(401);
 await post(account,'/api/talent/login',{email,password}).then(res=>assert.equal(res.status,403));
 const receipt=await verificationMail(email);
 assert.equal(receipt.recipient,email);
 assert.equal(receipt.status,'pending');
 assert.match(receipt.body,/Confirm your email within 24 hours/);
 const delivered=[];
 const {deliverReceipt}=await import('../src/mail.js');
 await deliverReceipt(db,{sendMail:async mail=>{delivered.push(mail);return {accepted:[mail.to]};}},'studio@example.test');
 assert.equal(delivered.length,1);
 assert.equal(delivered[0].to,email);
 assert.match(delivered[0].html,/Verify your email/);
 assert.match(delivered[0].html,/href="[^"]*#verify=[a-f0-9]{64}"/);
 await confirmAndSignIn(account,email);
 const user=(await account.agent.get('/api/talent/session')).body.user;assert.equal(user.email,email);assert.equal(user.role,'artist');assert.equal(user.status,'pending');assert.equal(user.visible,0);assert.equal(user.password_hash,undefined);
 assert.equal((await rows(db,'SELECT status FROM cms_email_outbox WHERE talent_account_id=?',[user.id]))[0].status,'sent');
 await account.agent.get('/api/talent/workspace').expect(200);
 await post(account,'/api/talent/profile',{name:'Artist registration fixture',profession:'Actor',city:'Dehradun',languages:'Hindi, English',skills:'Acting',bio:'Isolated automated test',visible:true}).then(res=>assert.equal(res.status,200));
 await request(app).get('/api/talent').expect(401);
 assert.equal((await account.agent.get('/api/talent').expect(200)).body.people.length,0);
 const review=await admin.get(`/admin/talent/${user.id}`).expect(200);assert.match(review.text,/Artist registration fixture/);
 await admin.post(`/admin/talent/${user.id}`).type('form').send({_csrf:adminCsrf,status:'approved',contact_checked:'on'}).expect(302);
 const listing=(await account.agent.get('/api/talent?city=Dehradun&profession=Actor&language=Hindi').expect(200)).body;assert.equal(listing.people[0].id,user.id);assert.equal(listing.people[0].email,undefined);
 await post(account,'/api/talent/logout',{}).then(res=>assert.equal(res.status,200));assert.equal((await account.agent.get('/api/talent/session')).body.user,null);
 await post(account,'/api/talent/login',{email:user.email,password,role:'hirer'}).then(res=>assert.equal(res.status,401));
 assert.equal((await account.agent.get('/api/talent/session')).body.user,null);
 await post(account,'/api/talent/login',{email:user.email,password,role:'artist'}).then(res=>assert.equal(res.status,200));assert.equal((await account.agent.get('/api/talent/session')).body.user.id,user.id);
 await post(account,'/api/talent/profile',{name:'Artist registration fixture',visible:false}).then(res=>assert.equal(res.status,200));assert.equal((await account.agent.get('/api/talent').expect(200)).body.people.length,0);
 assert.equal((await account.agent.get('/api/talent/session')).body.user.status,'approved');
 const updated=await post(account,'/api/talent/profile',{name:'Artist registration fixture',visible:true});
 assert.equal(updated.body.message,'Profile saved.');
 assert.ok((await account.agent.get('/api/talent').expect(200)).body.people.some(person=>person.id===user.id));
});
test('All 42 filmmaking roles across all eight departments register, retain their specialty and receive a workspace',async()=>{
 let count=0;
 for(const department of departments)for(const role of department.roles){
  const account=client(),email=`professional-${++count}@example.test`;
  const response=await post(account,'/api/talent/register',body(email,{role:'hirer',department:department.name,specialty:role.name}));assert.equal(response.status,201,`${role.name}: ${JSON.stringify(response.body)}`);
  await confirmAndSignIn(account,email);
  let user=(await account.agent.get('/api/talent/session')).body.user;assert.equal(user.department,department.name);assert.equal(user.specialty,role.name);assert.equal(user.profession,role.name);assert.equal(user.status,'pending');
  await account.agent.get('/api/talent/workspace').expect(200);await account.agent.get('/api/talent').expect(200);
  await post(account,'/api/talent/profile',{name:user.name,department:department.name,specialty:role.name,organisation:'Test studio',bio:'Test professional profile',city:'Dehradun',base_state:'Uttarakhand'}).then(res=>assert.equal(res.status,200,role.name));
  await post(account,'/api/talent/logout',{}).then(res=>assert.equal(res.status,200));await post(account,'/api/talent/login',{email,password}).then(res=>assert.equal(res.status,200,role.name));
  user=(await account.agent.get('/api/talent/session')).body.user;assert.equal(user.specialty,role.name);
  const review=await admin.get(`/admin/talent/${user.id}`).expect(200);assert.ok(review.text.includes(department.name.replaceAll('&','&amp;')));assert.ok(review.text.includes(role.name.replaceAll('&','&amp;').replaceAll(' / ',' / ')));
 }
 assert.equal(departments.length,8);assert.equal(count,42);
 const dashboard=await admin.get('/admin').expect(200);assert.match(dashboard.text,/All registrations/);assert.match(dashboard.text,/43/);
 const list=await admin.get('/admin/talent?role=hirer&per_page=100').expect(200);assert.match(list.text,/42 matching registrations/);
});
test('Registration rejects invalid roles, mismatched specialties, missing consent, duplicates and forged submissions',async()=>{
 const invalid=[{contact_phone:undefined},{contact_phone:'1111111111'},{role:'admin'},{consent:false},{adult:false},{password:'short'},{role:'hirer'},{role:'hirer',department:'Camera Department',specialty:'Producer'},{role:'artist',department:departments[0].name,specialty:'Director'}];
 for(let index=0;index<invalid.length;index++)await post(client(),'/api/talent/register',body(`invalid-${index}@example.test`,invalid[index])).then(res=>assert.equal(res.status,422));
 const duplicate=await post(client(),'/api/talent/register',body('artist-registration@example.test'));assert.equal(duplicate.status,422);
 await request(app).post('/api/talent/register').send(body('forged@example.test')).expect(403);
 const account=client();await post(account,'/api/talent/login',{email:'professional-1@example.test',password}).then(res=>assert.equal(res.status,200));
 await post(account,'/api/talent/profile',{name:'Test',department:'',specialty:''}).then(res=>assert.equal(res.status,422));
 await post(account,'/api/talent/profile',{name:'Test',department:'Camera Department',specialty:'Producer'}).then(res=>assert.equal(res.status,422));
 await post(account,'/api/talent/login',{email:'professional-1@example.test',password:'wrong-password'}).then(res=>assert.equal(res.status,401));
});
test('Registrations retain the five-per-hour limit and studio approval requirements',async()=>{
 const account=client();for(let index=0;index<5;index++)await post(account,'/api/talent/register',body(`limited-${index}@example.test`,{consent:false})).then(res=>assert.equal(res.status,422));
 await post(account,'/api/talent/register',body('limited-final@example.test')).then(res=>assert.equal(res.status,429));
 const credentials={email:'professional-1@example.test',password};
 const professional=client();
 await post(professional,'/api/talent/login',{...credentials,role:'admin'}).then(res=>assert.equal(res.status,422));
 await post(professional,'/api/talent/login',{...credentials,role:'artist'}).then(res=>assert.equal(res.status,401));
 assert.equal((await professional.agent.get('/api/talent/session')).body.user,null);
 await post(professional,'/api/talent/login',{...credentials,role:'hirer'}).then(res=>assert.equal(res.status,200));
 await post(professional,'/api/talent/enquiries',{artistId:1,project:'Test',message:'Test'}).then(res=>assert.equal(res.status,403));
});
test('Deleting and re-registering an email requires a fresh verification on the same browser',async()=>{
 const account=client(),email='repeat-registration@example.test';
 assert.equal((await post(account,'/api/talent/register',body(email))).status,201);
 const previous=await verificationMail(email);
 await confirmAndSignIn(account,email);
 const {user}= (await account.agent.get('/api/talent/session')).body;
 await admin.post(`/admin/talent/${user.id}/delete`).type('form')
  .send({_csrf:adminCsrf,confirm_delete:'delete',previous_email:email,previous_status:user.status}).expect(302);
 assert.equal((await account.agent.get('/api/talent/session')).body.user,null);
 assert.equal((await post(account,'/api/talent/register',body(email))).status,201);
 const fresh=await verificationMail(email);
 assert.notEqual(fresh.talent_account_id,user.id);
 assert.notEqual(verificationToken(fresh),verificationToken(previous));
 assert.equal((await post(account,'/api/talent/verify-email',{token:verificationToken(previous)})).status,422);
 assert.equal((await post(account,'/api/talent/login',{email,password})).status,403);
 assert.equal((await account.agent.get('/api/talent/session')).body.user,null);
 await rows(db,'UPDATE talent_accounts SET email_verification_expires_at=UTC_TIMESTAMP() WHERE id=?',[fresh.talent_account_id]);
 assert.equal((await post(account,'/api/talent/verify-email',{token:verificationToken(fresh)})).status,422);
 assert.equal((await post(account,'/api/talent/login',{email,password})).status,403);
 const renewed=await verificationMail(email);
 assert.notEqual(verificationToken(renewed),verificationToken(fresh));
 await confirmAndSignIn(account,email);
 assert.equal((await account.agent.get('/api/talent/session')).body.user.id,fresh.talent_account_id);
 assert.equal((await post(account,'/api/talent/verify-email',{token:verificationToken(renewed)})).status,422);
});

test('Remember me makes member cookies persistent and logout revokes them',async()=>{
 for(const [role,email] of [['artist','artist-registration@example.test'],['hirer','professional-1@example.test']]){
  const account=client();
  const signIn=rememberMe=>post(account,'/api/talent/login',{email,password,role,rememberMe});
  const temporary=await signIn(false);
  assert.equal(temporary.status,200);
  assert.doesNotMatch(temporary.headers['set-cookie'][0],/expires|max-age/i);
  const persistent=await signIn(true);
  assert.equal(persistent.status,200);
  const header=persistent.headers['set-cookie'][0];
  const expires=Date.parse(header.match(/Expires=([^;]+)/i)[1]);
  const remainingDays=(expires-Date.now())/86400000;
  assert.ok(remainingDays>29&&remainingDays<=30);
  const cookie=header.split(';')[0];
  assert.equal((await request(app).get('/api/talent/session').set('Cookie',cookie).expect(200)).body.user.email,email);
  assert.equal((await post(account,'/api/talent/logout',{})).status,200);
  assert.equal((await request(app).get('/api/talent/session').set('Cookie',cookie).expect(200)).body.user,null);
 }
});
