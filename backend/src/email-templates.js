const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const palette={ink:'#181614',black:'#090909',gold:'#D9A441',highlight:'#F5D890',ivory:'#F4EFE5',white:'#FFFFFF',muted:'#62584C',rule:'#E5D9C6'};
const studioUrl='https://kemsorstudio.com';
const splitBody=body=>String(body??'').split(/\r?\n\s*\r?\n/).filter(part=>part.trim()&&!/^kemsor studios$/i.test(part.trim()));

export function safeEmailUrl(value,match){
 try{
  const url=new URL(value);
  if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password&&match(url))return url.href;
 }catch{}
 return null;
}

export function brandedEmail({section,title,body,details=[],detailsLabel='REFERENCE',next,action,footerLink}){
 const paragraphs=splitBody(body).map(part=>`<p style="margin:0 0 16px;line-height:1.65;overflow-wrap:anywhere">${escapeHtml(part).replace(/\r?\n/g,'<br>')}</p>`).join('');
 const detailRows=details.map(([label,value])=>`<tr><td style="padding:11px 16px;border-top:1px solid ${palette.rule};overflow-wrap:anywhere">
  <span style="display:block;color:${palette.muted};font-size:12px;font-weight:bold">${escapeHtml(label)}</span>
  <strong style="display:block;margin-top:4px;color:${palette.ink}">${escapeHtml(value)}</strong>
 </td></tr>`).join('');
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} | Kemsor Studios</title></head>
<body style="margin:0;padding:0;background:${palette.ivory};color:${palette.ink};font:16px Arial,Helvetica,sans-serif">
 <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(title)}</div>
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${palette.ivory}">
  <tr><td align="center" style="padding:24px 12px">
   <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
   <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${palette.white}" style="max-width:600px;border:1px solid ${palette.rule};border-radius:12px">
    <tr><td bgcolor="${palette.black}" style="padding:22px 28px;border-top:4px solid ${palette.gold};border-radius:10px 10px 0 0">
     <a href="${studioUrl}/" style="text-decoration:none"><img src="${studioUrl}/assets/kemsor-logo-email.png" width="42" height="38" alt="" style="display:block;width:42px;height:38px;object-fit:contain;border:0;margin-bottom:10px"></a>
     <p style="margin:0;color:${palette.highlight};font-size:12px;font-weight:bold;letter-spacing:2px">KEMSOR STUDIOS</p>
     <p style="margin:8px 0 0;color:${palette.white};font-size:14px">${escapeHtml(section)}</p>
    </td></tr>
    <tr><td style="padding:28px;color:${palette.ink};font:16px Arial,Helvetica,sans-serif">
     <h1 style="margin:0 0 20px;color:${palette.ink};font:normal 30px/1.2 Georgia,serif;overflow-wrap:anywhere">${escapeHtml(title)}</h1>
     ${paragraphs}
     ${details.length?`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${palette.ivory}" style="margin-top:20px;border:1px solid ${palette.rule};border-radius:8px">
      <tr><td style="padding:12px 16px;color:${palette.muted};font-size:12px;font-weight:bold;letter-spacing:1px">${escapeHtml(detailsLabel)}</td></tr>
      ${detailRows}
     </table>`:''}
     ${next?`<p style="margin:20px 0 0;color:${palette.muted};font-size:14px;line-height:1.6">${escapeHtml(next)}</p>`:''}
     ${action?`<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px"><tr>
      <td bgcolor="${palette.gold}" style="border-radius:6px"><a href="${escapeHtml(action.href)}" style="display:inline-block;padding:12px 18px;color:${palette.black};text-decoration:none;font-weight:bold">${escapeHtml(action.label)}</a></td>
     </tr></table>`:''}
    </td></tr>
    <tr><td style="padding:18px 28px;border-top:1px solid ${palette.rule};color:${palette.muted};font:13px/1.6 Arial,Helvetica,sans-serif">
     Kemsor Studios · Dehradun<br><a href="mailto:info@kemsorstudio.com" style="color:${palette.ink}">info@kemsorstudio.com</a>
     ${footerLink?`<br><a href="${escapeHtml(footerLink.href)}" style="color:${palette.ink}">${escapeHtml(footerLink.label)}</a>`:''}
    </td></tr>
   </table>
   <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
 </table>
</body></html>`;
}

export function confirmationHtml({reference,body}){
 if(/^TALENT-RESET-\d+-[a-f0-9]{16}$/.test(reference||'')){
  const paragraphs=splitBody(body);
  const href=safeEmailUrl(paragraphs[2],url=>/^\/login\/(artist|director)\/$/.test(url.pathname)&&/^#reset=[a-f0-9]{64}$/.test(url.hash));
  return brandedEmail({title:'Reset your password',section:'TALENT NETWORK',
   body:paragraphs.filter((part,index)=>!(href&&index===2)&&!part.startsWith('Your reference:')).join('\n\n'),
   action:href?{label:'Create a new password',href}:undefined});
 }
 if(/^TALENT-PASSWORD-CHANGED-\d+-\d+$/.test(reference||''))return brandedEmail({
  title:'Your password was changed',section:'TALENT NETWORK',body,
 });
 if(/^TALENT-VERIFY-\d+-[a-f0-9]{16}$/.test(reference||'')){
  const paragraphs=splitBody(body);
  const href=safeEmailUrl(paragraphs.at(-1),url=>/^\/join\/(artist|director)\/$/.test(url.pathname)&&/^#verify=[a-f0-9]{64}$/.test(url.hash));
  return brandedEmail({
   title:'Verify your email',section:'TALENT NETWORK REGISTRATION',
   body:href?paragraphs.slice(0,-1).join('\n\n'):body,
   action:href?{label:'Verify your email',href}:undefined,
  });
 }
 if(!/^(KEM|APP|TALENT)-\d+$/.test(reference||''))return undefined;
 const application=reference.startsWith('APP-');
 const registration=reference.startsWith('TALENT-');
 return brandedEmail({
  title:registration?'Welcome to the Talent Network':application?'Your application is with us.':'Thanks for starting a conversation.',
  section:registration?'REGISTRATION CONFIRMED':application?'APPLICATION RECEIVED':'ENQUIRY RECEIVED',
  next:registration?'Your account is ready to use. The studio will review your profile before it can appear in the Talent Network directory.':application?'Our team will review your application and contact you if your profile matches the opportunity.':'Our team will review your enquiry and get back to you. You can reply to this email if there is anything you would like to add.',
  body:splitBody(body).filter(part=>!part.startsWith('Your reference:')).join('\n\n'),
  details:[['Reference',reference]],
  action:registration?{label:'Open your profile',href:`${studioUrl}/profile/`}:undefined,
 });
}

export function studioMessageHtml({receipt_key:key,subject,body}){
 if(/^(KEM|APP|TAL)-\d+-REPLY-/.test(key))return brandedEmail({
  title:subject,section:'Studio correspondence',body,details:[['Reference',key.split('-REPLY-')[0]]],
 });
 const confirmation=key?.startsWith('NEWS-')&&subject==='Confirm your KEMSOR news alerts';
 const subscription=key?.startsWith('NEWS-')&&subject==='Your KEMSOR news preferences are confirmed';
 const campaign=/^CAM-\d+-\d+$/.test(key);
 if(!confirmation&&!subscription&&!campaign)return undefined;
 const paragraphs=splitBody(body);
 const links=['Confirm your email within 48 hours:','You can unsubscribe at any time:','Read the studio story:','Unsubscribe:'];
 const takeLink=(label,match)=>{
  const part=paragraphs.findLast(part=>part.startsWith(label+'\n'));
  return safeEmailUrl(part?.split('\n')[1],match);
 };
 const subscriptionPath=path=>url=>url.pathname===`/api/newsletter/${path}`&&/^[a-f0-9]{64}$/.test(url.searchParams.get('token')||'');
 const confirmUrl=confirmation?takeLink(links[0],subscriptionPath('confirm')):null;
 const storyUrl=campaign?takeLink(links[2],url=>/^\/news\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/.test(url.pathname)||(['/news/','/press-media/'].includes(url.pathname)&&Boolean(url.hash))):null;
 const unsubscribe=subscription?takeLink(links[1],subscriptionPath('unsubscribe')):campaign?takeLink(links[3],subscriptionPath('unsubscribe')):null;
 return brandedEmail({
  title:subject,section:'Studio news',
  body:paragraphs.filter(part=>!links.some(label=>part.startsWith(label+'\n'))).join('\n\n'),
  next:confirmation?'This confirmation link is valid for 48 hours.':undefined,
  action:confirmUrl?{label:'Confirm news alerts',href:confirmUrl}:storyUrl?{label:'Read the studio story',href:storyUrl}:undefined,
  footerLink:unsubscribe?{label:'Unsubscribe from news alerts',href:unsubscribe}:undefined,
 });
}
