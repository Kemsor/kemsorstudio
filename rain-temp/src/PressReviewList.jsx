import React from 'react';
import {ArrowUpRight,Star} from 'lucide-react';
import './press-reviews.css';

const dates=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

function Rating({value}){
 const stars=value.match(/^([0-5](?:\.\d+)?)\s*(?:\/|out of)\s*5$/i);
 const score=stars&&Number(stars[1]);
 return <p className="press-review-rating">
  {stars&&score<=5&&<span className="press-review-stars" aria-hidden="true">
   {Array.from({length:5},(_,index)=>{
    const fill=Math.max(0,Math.min(1,score-index));
    return <span key={index}>
     <Star size={17}/>
     <span className="press-review-star-fill" style={{width:`${fill*100}%`}}><Star size={17} fill="currentColor"/></span>
    </span>;
   })}
  </span>}
  <span>{value}</span>
 </p>;
}

export default function PressReviewList({reviews,showProduction=false}){
 return <ul className="press-review-list" role="list">
  {reviews.map(review=><li key={review.id}>
   {showProduction&&<p className="press-review-film"><a href={`/productions/${encodeURIComponent(review.production_slug)}/#reviews`}>{review.production_title}</a></p>}
   {review.rating&&<Rating value={review.rating}/>}
   <h3>{review.title}</h3>
   {review.excerpt&&<blockquote><p>“{review.excerpt}”</p></blockquote>}
   <p className="press-review-attribution">
    {[review.critic,review.publication].filter(Boolean).join(', ')}
    {review.review_date&&<> · <time dateTime={review.review_date}>{dates.format(new Date(review.review_date+'T00:00:00Z'))}</time></>}
   </p>
   <a className="press-review-source" href={review.source_url} rel="noopener noreferrer">Read original review <ArrowUpRight size={15} aria-hidden="true"/></a>
  </li>)}
 </ul>;
}
