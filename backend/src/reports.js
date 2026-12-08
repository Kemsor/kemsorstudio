import {Router} from 'express';
import {hasModule} from './admin-modules.js';
import {careerApplicationStates,internshipRoleCondition} from './career-fields.js';
import {rows,audit} from './db.js';
import {canEdit,canEnquire} from './security.js';
import {categories,enquiryListScope,statuses} from './enquiry-options.js';

const adminOnly=user=>user?.role==='admin';
const dimensions={
 status:['Current status','status'],
 category:['Enquiry category','category',categories],
 priority:['Priority','priority'],
 applicationType:['Application type','application_type',{role:'Job opening',general:'General application',internship:'Internship',freelance:'Freelance crew'}],
 contentType:['Content type','type'],
 role:['Member role','role',{artist:'Artist / crew',hirer:'Film professional'}],
 visibility:['Profile visibility',"IF(visible=1,'Opted in','Not opted in')"],
 contactCheck:['Contact check',"IF(contact_checked=1,'Checked','Awaiting check')"],
 action:['Action',`CASE WHEN action IN ('create','update','delete','publish','review','approve','archive','restore','login','logout','download','download_report','snapshot') THEN action
  WHEN LEFT(action,5)='bulk_' THEN 'Bulk change' ELSE 'Other action' END`],
};
const statusMetric=(status,heading)=>[status,heading,`SUM(status='${status}')`];
const reportResources={
 enquiries:{label:'Enquiries',description:'Volume, enquiry forms, categories, priorities and follow-up status.',icon:'enquiries',table:'cms_enquiries',access:canEnquire,statuses,groups:['status','category','priority'],metrics:[statusMetric('new','New'),statusMetric('qualified','Qualified'),statusMetric('converted','Converted'),statusMetric('closed','Closed')]},
 applications:{label:'Careers',description:'Job postings, applications, repeat applicants and recruitment outcomes.',icon:'career',table:'career_applications',access:canEnquire,statuses:careerApplicationStates,groups:['status','applicationType']},
 content:{label:'Publishing',description:'Content created by type and current publishing status.',icon:'news',table:'cms_entries',access:canEdit,statuses:['draft','published','archived'],groups:['status','contentType'],metrics:[statusMetric('draft','Draft'),statusMetric('published','Published'),statusMetric('archived','Archived')]},
 activity:{label:'Admin activity',description:'Volume of recorded administrative actions by action type.',icon:'audit',table:'cms_audit',access:adminOnly,statuses:[],groups:['action']},
 registrations:{label:'Member registrations',description:'Registrations by member role, review status, contact check and profile visibility.',icon:'team',table:'talent_accounts',access:adminOnly,statuses:['pending','approved','suspended'],groups:['status','role','visibility','contactCheck'],metrics:[statusMetric('pending','Pending'),statusMetric('approved','Approved'),statusMetric('suspended','Suspended')]},
 talent:{label:'Talent enquiries',description:'Project enquiry volume and recorded responses from artists.',icon:'enquiries',table:'talent_enquiries',access:adminOnly,statuses:['new','interested','declined'],groups:['status'],metrics:[statusMetric('new','New'),statusMetric('interested','Interested'),statusMetric('declined','Declined')]},
 projects:{label:'FilmDesk submissions',description:'Volume and outcomes of work explicitly shared with KEMSOR.',icon:'production',table:'filmdesk_submissions',access:adminOnly,statuses:['received','reviewing','responded','closed'],groups:['status'],metrics:[statusMetric('received','Received'),statusMetric('reviewing','Reviewing'),statusMetric('responded','Responded'),statusMetric('closed','Closed')]},
};
const intakeSections={'contact':'Contact page','partnerships':'Partnership','artist-studio':'Artist Studio','other':'Other forms'};
const periods={
 day:{label:'Day',bucket:date=>`DATE(${date})`},
 week:{label:'Week',bucket:date=>`DATE_SUB(DATE(${date}),INTERVAL WEEKDAY(${date}) DAY)`},
 month:{label:'Month',bucket:date=>`DATE_FORMAT(${date},'%Y-%m-01')`},
 year:{label:'Year',bucket:date=>`DATE_FORMAT(${date},'%Y-01-01')`},
};
const fail=(message,status=422)=>{throw Object.assign(new Error(message),{status})};
export function csvCell(value){let text=String(value??'');if(/^\s*[=+@-]/.test(text)||/^[\t\r\n]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"'}
const day=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const label=value=>String(value||'Unspecified').replaceAll('_',' ').replace(/^\w/,letter=>letter.toUpperCase());

export function reportFilters(query,config){
 const now=Date.now(),to=query.to||new Date(now).toISOString().slice(0,10),from=query.from||new Date(now-29*86400000).toISOString().slice(0,10);
 if(!day(from)||!day(to)||from>to)fail('Choose a valid start and end date.');
 const period=query.period||'week',status=query.status||'',category=config.table==='cms_enquiries'?query.category||'':'';
 if(typeof period!=='string'||!Object.hasOwn(periods,period))fail('Choose a valid report interval.');
 if(status&&!config.statuses.includes(status))fail('Choose a valid report status.');
 if(category&&(typeof category!=='string'||!Object.hasOwn(categories,category)))fail('Choose a valid enquiry category.');
 return {from,to,period,status,category};
}

const dateRange=column=>`${column}>=? AND ${column}<DATE_ADD(?,INTERVAL 1 DAY)`;

async function breakdowns(db,config,where,params){
 const groups=await Promise.all(config.groups.map(async key=>{
  const [heading,expression,labels]=dimensions[key];
  const counts=await rows(db,`SELECT ${expression} AS label,COUNT(*) AS total FROM ${config.table} ${where} GROUP BY 1 ORDER BY total DESC,1`,params);
  return {heading,counts:counts.map(item=>({label:labels?.[item.label]||label(item.label),total:Number(item.total)}))};
 }));
 if(config.table==='cms_enquiries'){
  groups.push({heading:'Enquiry form',counts:await Promise.all(Object.entries(intakeSections).map(async ([section,label])=>{
   const scope=enquiryListScope({section});
   const [{total}]=await rows(db,`SELECT COUNT(*) AS total FROM cms_enquiries ${where} AND (${scope.where})`,[...params,...scope.params]);
   return {label,total:Number(total)};
  }))});
 }
 return groups;
}

const careerMetrics=[
 ['jobs_posted','Jobs posted'],['total','Applications'],['applicants','Distinct applicants'],
 ['repeat_applicants','Repeat applicants'],['repeat_applications','Applications from repeat applicants'],
 ['accepted','Accepted'],['rejected','Rejected'],['on_hold','On hold'],['internships_posted','Internships posted'],
];
async function careerPeriods(db,filters,where,params){
 const bucket=periods[filters.period].bucket;
 const email="NULLIF(LOWER(TRIM(email)), '')";
 const applicantCounts=groupByPeriod=>rows(db,`
  SELECT ${groupByPeriod?'period,':'NULL AS period,'} SUM(applications) AS total,COUNT(applicant) AS applicants,
   SUM(IF(applicant IS NOT NULL AND applications>1,1,0)) AS repeat_applicants,
   SUM(IF(applicant IS NOT NULL AND applications>1,applications,0)) AS repeat_applications,
   SUM(accepted) AS accepted,SUM(rejected) AS rejected,SUM(on_hold) AS on_hold
  FROM (
   SELECT ${groupByPeriod?`${bucket('created_at')} AS period,`:''} ${email} AS applicant,COUNT(*) AS applications,
    SUM(status='accepted') AS accepted,SUM(status='rejected') AS rejected,SUM(status='on_hold') AS on_hold
   FROM career_applications ${where} GROUP BY ${groupByPeriod?'1,2':'1'}
  ) applicant_counts ${groupByPeriod?'GROUP BY period':''}`,params);
 const [totalRows,trend,postings]=await Promise.all([
  applicantCounts(false),
  applicantCounts(true),
  rows(db,`WITH opportunities AS (
    SELECT id,published_at,(${internshipRoleCondition}) AS internship FROM cms_entries WHERE type='career'
     AND LOWER(slug) NOT REGEXP '^(sample|dummy|example|test)(-|$)'
     AND LOWER(title) NOT REGEXP '^(sample|dummy|example)([^[:alnum:]_]|$)'
     AND LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.category')),'')) NOT REGEXP 'sample|example'
   )
   SELECT ${bucket('first_posted_at')} AS period,SUM(o.internship=0) AS jobs_posted,SUM(o.internship=1) AS internships_posted
   FROM (
    SELECT id,MIN(posted_at) AS first_posted_at FROM (
     SELECT id,published_at AS posted_at FROM opportunities WHERE published_at IS NOT NULL
     UNION ALL
     SELECT e.id,CAST(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(r.snapshot,'$.published_at')),'null') AS DATETIME)
     FROM cms_entry_revisions r JOIN opportunities e ON e.id=r.content_id
     WHERE JSON_UNQUOTE(JSON_EXTRACT(r.snapshot,'$.status'))='published'
    ) publication_dates GROUP BY id
   ) first_postings JOIN opportunities o ON o.id=first_postings.id WHERE ${dateRange('first_posted_at')} AND first_posted_at<=UTC_TIMESTAMP()
   GROUP BY 1`,[filters.from,filters.to]),
 ]);
 const byPeriod=new Map(trend.map(item=>[item.period,item]));
 for(const posting of postings)byPeriod.set(posting.period,{...byPeriod.get(posting.period),...posting});
 const totals={...totalRows[0]};
 for(const key of ['jobs_posted','internships_posted'])totals[key]=postings.reduce((sum,row)=>sum+Number(row[key]),0);
 return {totals,trend:[...byPeriod.values()].sort((a,b)=>b.period.localeCompare(a.period)),metrics:careerMetrics};
}

async function buildReport(db,config,filters){
 const conditions=[dateRange('created_at')],params=[filters.from,filters.to];
 if(filters.status){conditions.push('status=?');params.push(filters.status)}
 if(filters.category){conditions.push('category=?');params.push(filters.category)}
 const where='WHERE '+conditions.join(' AND ');
 const breakdown=breakdowns(db,config,where,params);
 if(config.table==='career_applications'){
  const [data,groups]=await Promise.all([careerPeriods(db,filters,where,params),breakdown]);
  return {...data,groups};
 }
 const metrics=[['total','Total','COUNT(*)'],...(config.metrics||[])];
 const selectMetrics=metrics.map(([key,,expression])=>`${expression} AS \`${key}\``).join(',');
 const [trend,groups]=await Promise.all([
  rows(db,`SELECT ${periods[filters.period].bucket('created_at')} AS period,${selectMetrics} FROM ${config.table} ${where} GROUP BY 1 ORDER BY 1 DESC`,params),
  breakdown,
 ]);
 const totals=Object.fromEntries(metrics.map(([key])=>[key,trend.reduce((sum,row)=>sum+Number(row[key]),0)]));
 return {totals,trend,metrics,groups};
}

export function reportsRouter(db){
 const router=Router();
 const allowedFor=user=>Object.entries(reportResources).filter(([key,config])=>config.access(user)&&hasModule(user,'report_'+key));
 const renderReport=async(req,res)=>{
  const allowed=allowedFor(req.user);
  if(!allowed.length)fail('Report access required.',403);
  const type=req.params.type||req.query.type||allowed[0][0];
  if(!allowed.some(([key])=>key===type))fail('You do not have access to this report.',403);
  const report=reportResources[type],reportUrl=`/admin/reports/${type}`;
  const filters=reportFilters(req.query,report);
  const connection=await db.getConnection();
  let data;
  try{
   await rows(connection,'SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
   await connection.beginTransaction();
   data=await buildReport(connection,report,filters);
   await connection.commit();
  }catch(error){
   await connection.rollback();
   throw error;
  }finally{
   connection.release();
  }
  const interval=periods[filters.period].label;
  if(req.path.endsWith('.csv')){
   const metricValues=record=>data.metrics.map(([key])=>Number(record[key]||0));
   const csv=[
    [report.label,filters.from,filters.to],['Interval',interval],['Dates','UTC'],
    ...(report.statuses.length?[['Status',filters.status?label(filters.status):'All statuses']]:[]),
    ...(type==='enquiries'?[['Enquiry category',categories[filters.category]||'All categories']]:[]),
    ...(type==='applications'?[['Counting method','First recorded job and internship publications, applications by receipt date and current status, repeat applicants grouped by email within the range or period shown.']]:[]),
    [],['Selected range totals',...data.metrics.map(([,heading])=>heading)],['Total',...metricValues(data.totals)],
    [],[`${interval} starting (UTC)`,...data.metrics.map(([,heading])=>heading)],
    ...data.trend.map(item=>[item.period,...metricValues(item)]),
    [],['Breakdown','Category','Count'],...data.groups.flatMap(group=>group.counts.map(item=>[group.heading,item.label,item.total])),
   ];
   await audit(db,req.user,'download_report',type,String(data.totals.total||0));
   return res.set({'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="kemsor-${type}-${filters.from}-to-${filters.to}.csv"`}).send('\uFEFF'+csv.map(line=>line.map(csvCell).join(',')).join('\r\n'));
  }
  res.render('reports',{report,reportType:type,reportUrl,reportOptions:allowed.map(([value,{label}])=>({value,label})),filters,categories,interval,periodOptions:Object.entries(periods).map(([value,{label}])=>[value,label]),...data,downloadUrl:`${reportUrl}/download.csv?${new URLSearchParams(filters)}`});
 };
 router.get('/admin/reports',async(req,res)=>{
  const allowed=allowedFor(req.user);if(!allowed.length)fail('Report access required.',403);
  if(Object.keys(req.query).some(key=>['type','from','to','period','status','category','q','p','per_page'].includes(key)))return renderReport(req,res);
  res.render('reports-index',{reports:allowed.map(([key,config])=>({key,...config}))});
 });
 router.get('/admin/reports/download.csv',renderReport);
 router.get('/admin/reports/:type/download.csv',renderReport);
 router.get('/admin/reports/:type',renderReport);
 return router;
}
