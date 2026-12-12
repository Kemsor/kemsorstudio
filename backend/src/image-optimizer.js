import sharp from 'sharp';
import {stat} from 'node:fs/promises';

const mediaPreviews = new Map();

export async function mediaImagePreview(filename, maxDimension) {
 const {size,mtimeMs}=await stat(filename);
 const key=`${filename}:${size}:${mtimeMs}:${maxDimension}`;
 if(!mediaPreviews.has(key)){
  if(mediaPreviews.size>=48)mediaPreviews.delete(mediaPreviews.keys().next().value);
  const preview=sharp(filename,{limitInputPixels:100000000,animated:false,failOn:'error'})
   .rotate().resize({width:maxDimension,height:maxDimension,fit:'inside',withoutEnlargement:true})
   .webp({quality:77,effort:3}).toBuffer()
   .then(data=>data.length<size?data:null);
  mediaPreviews.set(key,preview);
  preview.catch(()=>{if(mediaPreviews.get(key)===preview)mediaPreviews.delete(key);});
 }
 return mediaPreviews.get(key);
}

// Decode, orient and re-encode rather than trusting a browser MIME label.
export async function optimizeImage(file,maxDimension=2400){
 try{
  const image=sharp(file.buffer,{limitInputPixels:100000000,animated:false,failOn:'error'});
  const metadata=await image.metadata();
  if(!['jpeg','png','webp','avif','heif'].includes(metadata.format))throw new Error('unsupported');
  const {data,info}=await image.rotate().resize({width:maxDimension,height:maxDimension,fit:'inside',withoutEnlargement:true}).webp({quality:82,effort:4}).toBuffer({resolveWithObject:true});
  return {...file,buffer:data,size:data.length,mimetype:'image/webp',optimizedWidth:info.width,optimizedHeight:info.height};
 }catch{throw Object.assign(new Error('This image could not be opened. Choose a valid photo or image file and try again.'),{status:422})}
}
