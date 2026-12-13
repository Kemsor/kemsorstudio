import React from 'react';
import {CmsText,useCms} from '../CmsContent';
import {InnerPageBanner} from '../ManagedHero';
import SectionSubmenu from '../SectionSubmenu';
import StudioImage from '../StudioImage';
import {mediaImageUrl} from '../../../shared/media-images.js';
import './team-page.css';

export default function TeamPage(){
 const {entries,connected}=useCms();
 const team=entries.filter(entry=>entry.type==='team'&&entry.metadata?.board_member!==true);

 return <>
  <InnerPageBanner className="inner-page-banner-compact" headingId="team-title">
   <h1 id="team-title">KEMSOR Team</h1>
  </InnerPageBanner>
  <SectionSubmenu section="studio" page="team"/>
  <div className="team-directory" aria-label="Team members" role="region">
   {team.length>0?<div className="team-directory-grid">
    {team.map(member=><article className="team-member" key={member.id} id={`team-${member.slug}`}>
     {member.image_url&&<figure className="team-member-portrait">
      <StudioImage src={mediaImageUrl(member.image_url,'article')} alt={member.image_alt||member.title}
       width="640" height="800" loading="lazy" decoding="async"/>
     </figure>}
     <div className="team-member-copy">
      <h2>{member.title}</h2>
      {member.metadata?.role&&<p className="team-member-role">{member.metadata.role}</p>}
      {member.summary&&<p>{member.summary}</p>}
      <CmsText text={member.body} richText={member.metadata?.rich_text}/>
     </div>
    </article>)}
   </div>:connected&&<p>Team profiles will be added soon.</p>}
  </div>
 </>;
}
