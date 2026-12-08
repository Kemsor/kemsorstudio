import React from 'react';
import {artistStudioShootGoals} from '../../../shared/artist-studio-enquiry.js';
import EnquiryForm from '../EnquiryForm';
import PageBreadcrumbs from '../PageBreadcrumbs';
import './artist-studio-enquiry.css';

export default function ArtistStudioEnquiryPage(){
 const goal=new URLSearchParams(location.search).get('goal');
 return <div className="artist-studio-enquiry">
  <PageBreadcrumbs parentPage="artist-digital-media-studio" label="Enquiry"/>
  <h1>Tell us about your shoot</h1>
  <p>Share what you’re planning and what you’d like the shoot to achieve.</p>
  <EnquiryForm standalone artistBrief showHeading={false} sectionId={null}
   initialShootGoal={artistStudioShootGoals.includes(goal)?goal:''}/>
 </div>;
}
