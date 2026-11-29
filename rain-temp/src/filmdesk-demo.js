import {filmDeskGoals,filmDeskTools} from '../../shared/filmdesk.js';
import {departmentExamples} from './filmdesk-department-examples.js';

const storageKey='kemsor.filmdesk.demo.v1';
export const demoUser={id:'demo',department:'',specialty:''};
export const demoSettings={
 script_submissions_enabled:true,
 script_terms_version:'demo-v1',
 script_terms:'This walkthrough uses fictional material. The selected sections and acknowledgement are saved in this browser. Nothing is sent to Kemsor Studios or a third-party service.',
};

export const exampleBrief={
 title:'The Last Bus to Mussoorie',budget:240000,currency:'INR',language:'Hindi with English subtitles',timeline:'Two shoot days in week 3',
 onboarding:{
  department:'Creative & Executive Leadership (Above-the-Line)',professional_role:'Director',objective:'production',material:'idea',confirmed:true,
  answers:{
   material_notes:'A fictional short about a young sound recordist who must choose between catching the last bus and helping a stranded musician.',
   scope:'A 12-minute drama with two speaking roles, a bus shelter and a café interior.',
   shoot_window:'Two shoot days with daylight pickups and one dusk setup.',
   resources:'Small crew, basic camera kit and a rehearsal space are assumed for this example.',
  },
  constraints:'Two locations, no moving bus sequence, and a ₹2,40,000 planning ceiling.',
  assumptions:'All crew, rates, permits, availability and example research are fictional. Allow one weather hold.',
 },
};

const originalExampleKey='director';
const examples=[{key:originalExampleKey,brief:exampleBrief},...departmentExamples.map(item=>({
 key:item.key,
 plan:item.plan,
 brief:{
  title:item.title,budget:item.budget,currency:'INR',language:item.language,timeline:item.timeline,
  onboarding:{
   department:item.department,professional_role:item.role,objective:item.objective,material:item.material,
   confirmed:true,answers:item.answers,constraints:item.constraints,assumptions:item.assumptions,
  },
 },
}))];

const money=(value,currency)=>new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:2}).format(value);
const estimate=(value,ratio)=>Math.round(value*ratio*100)/100;

export function draftDemoPlan(project){
 const {onboarding:brief,title,budget,currency,language,timeline}=project;
 const goal=filmDeskGoals.find(item=>item.id===brief.objective);
 const detail=goal?.questions.map(([key])=>brief.answers?.[key]).filter(Boolean).join('\n')||'Define the practical scope before committing resources.';
 const source=brief.answers?.material_notes||brief.answers?.story_seed||'Develop a one-paragraph premise from the brief before writing a scene list.';
 const example=title===exampleBrief.title;
 const cap=Number(budget)||0;
 const allocations=[['Preparation and casting',.15],['Shoot crew and equipment',.45],['Locations and logistics',.15],['Post and delivery',.15]];
 const costed=allocations.map(([label,ratio])=>[label,estimate(cap,ratio)]);
 const reserve=estimate(cap-costed.reduce((sum,[,amount])=>sum+amount,0),1);
 const costs=cap>0?[...costed,['Contingency',reserve]].map(([label,amount])=>`${label}: ${money(amount,currency)}`).join('\n'):'No budget entered. Collect supplier quotes for prep, shoot, logistics and post, then add a contingency.';
 return {
  story:`${example?'Logline: A young sound recordist has one chance to catch the last bus, until a stranded musician asks for help.':'Working premise'}\n${source}\n\nNext draft: identify the lead’s objective, the obstacle and the decision that changes the ending.`,
  breakdown:`Scope from the confirmed brief\n${detail}\n\n${example?'Scene 1 · Bus shelter, dusk: two cast, bench, instrument case, practical light.\nScene 2 · Café, interior: two cast, counter dressing, clean dialogue.':'For each scene or work package, list cast, props, equipment, permissions and departmental dependencies.'}\nOwners: director confirms priorities, AD owns the breakdown, production signs off resources.`,
  timeline:`Target: ${timeline||'Dates to confirm'}\nWeek 1 · Lock scope and request permissions and quotes.\nWeek 2 · Confirm availability, rehearse and test equipment.\nWeek 3 · ${example?'Day 1: café interiors. Day 2: exterior and dusk coverage.':'Schedule capture or production milestones according to dependencies.'}\nFallback scenario · Prioritise indoor work and move exterior coverage into the weather hold. Allow one additional shoot day if the hold is used.\nWeeks 4–5 · Edit, review and deliver.`,
  budget:`Planning ceiling: ${cap?money(cap,currency):'to confirm'}\n${costs}${cap>0?`\nBase scenario: ${money(cap,currency)}.\nExtra-day scenario: ${money(estimate(cap,1.12),currency)}, including a sample 12% uplift.`:''}\n\nThese are illustrative allocations. Replace them with quotes before committing spend.`,
  cast:`Fictional candidate records\n${example?'Anaya Rao · Sound recordist. Audition focus: quiet urgency and listening.\nKabir Sethi · Musician. Audition focus: natural dialogue and instrument handling.':'Candidate A · Lead role. Review a dialogue sample and confirm availability.\nCandidate B · Supporting role. Check fit, availability and usage permissions.'}\nAvailability and credits: sample placeholders. Confirm casting requirements and permission before contacting anyone.`,
  crew:`Fictional crew records\nMira Joshi · Assistant director · scene order and call sheets.\nAarav Sen · Camera lead · coverage, kit and lighting tests.\nTara Mehta · Location sound · dialogue, room tone and sync.\nConfirm availability, rates and deliverables before booking.`,
  locations:`${example?'Bus shelter · Scout at dusk, check pedestrian flow and hold an indoor fallback.\nCafé · Confirm owner permission, controllable music and accessible loading.':'Shortlist locations against access, sound, power, permits and travel time.'}\nProduction checks: public access, transport, weather cover, location release and site safety.`,
  post:`Ingest and verify footage, sound and backups.\nPicture: assembly → team review → picture lock.\nFinishing: dialogue edit, mix, colour and captions.\nDelivery: review screener, master, subtitle file and QC checklist.\nLanguage: ${language||'Confirm before delivery'}.`,
  pitch:`${title}\n${source}\n\nProposed handoff: one-page synopsis, reference list, team roles, preliminary schedule and budget.\nAsk: approve the scope for the next development milestone or authorise quote collection.`,
  notes:`Goal: ${goal?.label||'Production planning'}\nConstraints: ${brief.constraints||'None recorded'}\nAssumptions: ${brief.assumptions||'None recorded'}\n\nSample research: Hill Road at Dusk (fictional reference for light and tone); One Stop Left (fictional reference for a two-character scene).\nProvenance: user-entered brief and built-in fictional demo records. No GPT, IMDb or studio database connection.`,
 };
}

const fail=(condition,message)=>{if(!condition)throw new Error(message);};
const emptyPlan=()=>Object.fromEntries(filmDeskTools.map(([key])=>[key,'']));
const getStore=()=>JSON.parse(localStorage.getItem(storageKey)||'{"projects":[]}');
const putStore=store=>localStorage.setItem(storageKey,JSON.stringify(store));
const timestamp=()=>new Date().toISOString();
const publicProject=({submissions,sampleAttachment,...project})=>project;

export function loadCompletedExamples(){
 const store=getStore();
 const saved=new Map(store.projects.filter(project=>project.completedExample).map(project=>[
  project.completedExample===true?originalExampleKey:project.completedExample,project,
 ]));
 const additions=[];
 for(const {key,brief,plan} of examples){
  if(saved.has(key))continue;
  const project={
   ...brief,id:crypto.randomUUID(),completedExample:key,revision:1,reviewed_revision:1,
   plan:plan||draftDemoPlan(brief),submissions:[],
  };
  additions.push(project);
  saved.set(key,project);
 }
 if(additions.length){
  store.projects.push(...additions);
  putStore(store);
 }
 return saved.get(originalExampleKey).id;
}

export async function demoApi(path,data){
 const match=path.match(/^\/api\/production\/projects(?:\/([^/]+)(?:\/(\w+))?)?$/);
 fail(match,'Unknown demo action.');
 const [,id,action]=match;
 const store=getStore();
 if(!id){
  if(!data)return {projects:store.projects.map(publicProject)};
  const id=crypto.randomUUID();
  store.projects.unshift({...data,id,revision:1,reviewed_revision:null,plan:emptyPlan(),submissions:[]});
  putStore(store);
  return {id};
 }
 const project=store.projects.find(item=>item.id===id);
 fail(project,'Demo workspace could not be found.');
 if(!action)return {project:publicProject(project),submissions:project.submissions};
 fail(Number(data?.revision)===project.revision,'This workspace changed. Reopen it before saving.');
 if(action==='setup'||action==='plan'||action==='sample'){
  if(action==='setup'){
   const {revision,...fields}=data;
   Object.assign(project,fields);
  }else if(action==='plan')project.plan=Object.fromEntries(filmDeskTools.map(([key])=>[key,data[key]||'']));
  else{
   project.sampleAttachment=true;
   project.script_name='sample-scene.txt';
  }
  project.revision++;
  project.reviewed_revision=null;
 }else if(action==='review'){
  fail(data.approved&&Object.values(project.plan).some(value=>value.trim()),'Review and confirm a completed plan first.');
  project.reviewed_revision=project.revision;
 }else if(action==='submit'){
  fail(project.reviewed_revision===project.revision,'Approve this saved version first.');
  fail(data.terms_accepted&&data.share_confirmed&&data.terms_version===demoSettings.script_terms_version,'Accept the demo terms first.');
  const sections=Object.fromEntries([...new Set(data.sections)].filter(key=>project.plan[key]?.trim()).map(key=>[key,project.plan[key]]));
  const attachment=data.include_script&&project.sampleAttachment?project.script_name:null;
  fail(Object.keys(sections).length||attachment,'Choose material to share.');
  fail(!project.submissions.some(item=>item.project_revision===project.revision),'This version already has a demo acknowledgement.');
  const id=crypto.randomUUID().slice(0,8).toUpperCase();
  const reference=`DEMO-${id}`;
  project.submissions.unshift({id,reference,project_revision:project.revision,status:'received (simulated)',created_at:timestamp(),sections,attachment});
  putStore(store);
  return {id,reference};
 }else throw new Error('Unknown demo action.');
 putStore(store);
 return {revision:project.revision};
}

export const sampleScene='THE LAST BUS TO MUSSOORIE · FICTIONAL DEMO\n\nEXT. BUS SHELTER — DUSK\nA sound recordist lowers her headphones. A musician closes an instrument case beside her. The road is quiet.';

function download(name,body,type){
 const url=URL.createObjectURL(new Blob([body],{type}));
 const link=document.createElement('a');
 link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function downloadDemoScene(project){
 const text=project.title===exampleBrief.title?sampleScene:`${project.title} · FICTIONAL DEMO\n\nSample material\n${project.onboarding.answers?.material_notes||'No source material in this sample.'}`;
 download('sample-scene.txt',text,'text/plain;charset=utf-8');
}
const csvCell=value=>{
 const text=String(value??'');
 return '"'+(/^[\s]*[=+@-]/.test(text)?"'"+text:text).replaceAll('"','""')+'"';
};
export function downloadDemoPlan(project){
 fail(project.reviewed_revision===project.revision,'Review this saved version before exporting.');
 const rows=[['Section','FilmDesk demo working document'],['Project',project.title],['Version',project.revision],['Notice','Fictional sample data and illustrative estimates'],['Role',project.onboarding.professional_role],['Constraints',project.onboarding.constraints],['Assumptions',project.onboarding.assumptions],...filmDeskTools.filter(([key])=>project.plan[key]?.trim()).map(([key,label])=>[label,project.plan[key]])];
 download('filmdesk-demo-plan.csv','\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
