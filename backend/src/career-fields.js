import careerOptions from '../../shared/career-editor-options.json' with {type:'json'};
export {careerOptions};
export const careerApplicationStates=['new','reviewing','shortlisted','accepted','rejected','on_hold'];
const fail=message=>{throw Object.assign(new Error(message),{status:422});};
const key=value=>value.toLowerCase().replace(/[^a-z]/g,'');
export function careerFields(body,previous={}){
 const choose=(field,choices,label,allowLegacy=false)=>{
  const raw=body[field]===undefined?(previous[field]||''):body[field];
  if(typeof raw!=='string')fail(`Choose a valid ${label}.`);
  const value=raw.trim();if(!value)return '';
  const selected=choices.find(choice=>key(choice)===key(value));if(selected)return selected;
  if(allowLegacy&&value===previous[field]&&value.length<=200)return value;
  fail(`Choose a valid ${label}.`);
 };
 return {role:choose('role',careerOptions.employmentTypes,'employment / engagement type',true),work_arrangement:choose('work_arrangement',careerOptions.workArrangements,'work arrangement')};
}

export const careerApplicationSections={'':'Career applications',internship:'Internship applications',freelance:'Freelance crew applications'};
export function careerApplicationSection(value){
 return typeof value==='string'&&Object.hasOwn(careerApplicationSections,value)?value:'';
}

export const internshipRoleCondition="COALESCE(LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(metadata,'$.role')))),'')='internship'";
