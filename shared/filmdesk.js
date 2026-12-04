const creative='Creative & Executive Leadership (Above-the-Line)';
const production='Production Office & Management';
export const filmDeskRoles=[
 {role:'Producer',department:creative,label:'Producer / independent producer'},
 {role:'Producer-director',department:creative},
 {role:'Line Producer',department:production,label:'Line producer'},
 {role:'Unit Production Manager (UPM)',department:production,label:'Production manager'},
 {role:'Director',department:creative},
 {role:'Writer-director',department:creative},
 {role:'Screenwriter / Writer',department:creative,label:'Screenwriter'},
 {role:'Department lead',department:production},
 {role:'Post-Production Supervisor',department:'Post-Production (After Shooting)',label:'Post-production supervisor'},
];

export const filmDeskGoals=[
 {id:'story',label:'Develop an idea or story',tools:['story','pitch'],questions:[['story_seed','What is the idea or story so far?'],['audience','Who is it for?'],['development_need','What would you like to develop next?']]},
 {id:'production',label:'Plan a production',tools:['breakdown','timeline','budget','cast','crew','locations'],questions:[['scope','What are you planning to make?'],['shoot_window','What dates or number of shoot days are you considering?'],['resources','Which people, places or resources are already confirmed?']]},
 {id:'department',label:'Prepare your department’s work',tools:['breakdown','crew','timeline'],questions:[['department_task','What does your department need to deliver?'],['dependencies','Which other departments or approvals do you depend on?'],['resources','What resources are confirmed or still needed?']]},
 {id:'research',label:'Research people or reference films',tools:['cast','crew','notes'],questions:[['research_subject','Which people, roles or reference films are you researching?'],['research_criteria','What makes a useful match?'],['research_sources','Which sources or confirmed records do you already have?']]},
 {id:'post',label:'Plan post-production',tools:['post','timeline','budget'],questions:[['edit_stage','Where is the edit or footage now?'],['deliverables','Which versions or delivery formats do you need?'],['handover','What needs to be handed over, reviewed or approved?']]},
 {id:'pitch',label:'Prepare a pitch or proposal',tools:['pitch','story','budget'],questions:[['pitch_audience','Who will receive the pitch?'],['pitch_ask','What decision or support are you asking for?'],['pitch_evidence','Which story, team, budget or reference details can you substantiate?']]},
];
export const filmDeskVisitorQuestions={
 story:['What’s the idea or story so far?','What part do you want help developing?'],
 production:['What are you making?','What dates, locations, or crew are already confirmed?'],
 department:['What does your department need to deliver?','Which other teams or approvals does it depend on?'],
 research:['Who or what are you looking for?','What would make a good match?'],
 post:['What stage are the footage or edit at?','What versions or formats do you need to deliver?'],
 pitch:['Who’s receiving the pitch, and what are you asking for?','What materials do you already have?'],
};
export const filmDeskMaterials=[{id:'idea',label:'Idea, brief or outline'},{id:'screenplay',label:'Screenplay'},{id:'documents',label:'Production documents'},{id:'footage',label:'Footage or edit notes'},{id:'scratch',label:'Starting from scratch'}];
export const filmDeskTools=[
 ['story','Story development','Shape a logline, characters, treatment and open story questions.'],
 ['breakdown','Breakdown & department plans','Record scene requirements, department tasks and dependencies.'],
 ['timeline','Schedule scenarios','Compare dates, milestones, dependencies and assumptions.'],
 ['budget','Budget scenarios','Compare estimated costs and contingencies. Mark confirmed rates and their source.'],
 ['cast','Cast research','Record candidates, credits, source links and availability to confirm.'],
 ['crew','Crew research & planning','Record departments, candidates, verified credits and roles still needed.'],
 ['locations','Locations & logistics','Plan permissions, access, travel, accommodation and location requirements.'],
 ['post','Post-production planning','Track edit, sound, colour, VFX, review rounds and delivery requirements.'],
 ['pitch','Pitch & presentation materials','Draft your proposal, audience, team, budget summary and specific ask.'],
 ['notes','Confirmed records & references','Separate confirmed facts and source links from estimates and assumptions.'],
];
