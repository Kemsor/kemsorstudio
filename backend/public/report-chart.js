const numberFormat=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2});
const compactFormat=new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1});
const shortDate=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
const monthDate=new Intl.DateTimeFormat('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'});
const calendarDay=label=>new Date(label+'T00:00:00Z');
const dateLabel=stamp=>new Date(stamp).toISOString().slice(0,10);

function movePeriod(stamp,period,amount){
 const date=new Date(stamp);
 if(period==='year')date.setUTCFullYear(date.getUTCFullYear()+amount);
 else if(period==='month')date.setUTCMonth(date.getUTCMonth()+amount);
 else date.setUTCDate(date.getUTCDate()+amount*(period==='week'?7:1));
 return date.getTime();
}

function periodStart(label,period){
 const date=calendarDay(label);
 if(period==='year')date.setUTCMonth(0,1);
 else if(period==='month')date.setUTCDate(1);
 else if(period==='week')date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
 return date.getTime();
}

function timeline(rows,range,metric){
 const points=[];
 const addGap=(first,last)=>{
  if(first>last)return;
  points.push({stamp:first,label:dateLabel(first),value:0});
  if(last>first)points.push({stamp:last,label:dateLabel(last),value:0});
 };
 let next=periodStart(range.from,range.period);
 for(const row of rows){
  const stamp=calendarDay(row.label).getTime();
  addGap(next,movePeriod(stamp,range.period,-1));
  points.push({stamp,label:row.label,value:row.values[metric]});
  next=movePeriod(stamp,range.period,1);
 }
 addGap(next,periodStart(range.to,range.period));
 return points;
}

function axisStep(maximum){
 const rough=maximum/4;
 const magnitude=10**Math.floor(Math.log10(rough));
 return Math.max(1,magnitude*([1,2,5,10].find(step=>step*magnitude>=rough)??10));
}

for(const chart of document.querySelectorAll('.report-chart')){
 const select=chart.querySelector('[data-chart-metric]'),plot=chart.querySelector('.report-chart-plot');
 if(!plot)continue;
 const canvas=plot.querySelector('canvas'),context=canvas.getContext('2d');
 if(!context)continue;
 const range=JSON.parse(plot.dataset.chartRange);
 const readout=plot.querySelector('.report-chart-value'),benchmark=plot.querySelector('[data-chart-benchmark]');
 const rows=Array.from(chart.querySelectorAll('[data-chart-values]'),row=>({
  label:row.querySelector('th').textContent,
  values:JSON.parse(row.dataset.chartValues),
 }));
 let points=[],target=null,selected=0,screen=[];
 const format=value=>value===null?'Unavailable':numberFormat.format(value)+(select.selectedOptions[0].dataset.unit==='percent'?'%':'');
 const tickLabel=point=>{
  if(!range)return point.label;
  if(range.period==='year')return point.label.slice(0,4);
  return (range.period==='month'||range.from.slice(0,4)!==range.to.slice(0,4)?monthDate:shortDate).format(point.stamp);
 };

 function draw(){
  const {width,height}=canvas.getBoundingClientRect();
  if(!width||!height)return;
  const ratio=window.devicePixelRatio||1;
  canvas.width=Math.round(width*ratio);
  canvas.height=Math.round(height*ratio);
  context.scale(ratio,ratio);
  const styles=getComputedStyle(chart);
  const ink=styles.getPropertyValue('--studio-ink').trim()||'#26221c';
  const muted=styles.getPropertyValue('--studio-muted').trim()||'#625b53';
  const grid=styles.getPropertyValue('--studio-line').trim()||'#e5dfd5';
  const accent=styles.getPropertyValue('--studio-accent').trim()||'#79501d';
  const max=points.reduce((value,point)=>Math.max(value,point.value??0),Math.max(1,target??0));
  const step=axisStep(max),ceiling=Math.ceil(max/step)*step;
  const percent=select.selectedOptions[0].dataset.unit==='percent';
  const tick=value=>compactFormat.format(value)+(percent?'%':'');
  context.font='12px system-ui, sans-serif';
  const left=context.measureText(tick(ceiling)).width+16,right=width-26,top=16,bottom=height-37;
  const start=points[0].stamp,end=points.at(-1).stamp;
  const x=stamp=>start===end?(left+right)/2:left+8+(stamp-start)/(end-start)*(right-left-16);
  const y=value=>bottom-value/ceiling*(bottom-top);
  const line=(x1,y1,x2,y2)=>{
   context.beginPath();context.moveTo(x1,y1);context.lineTo(x2,y2);context.stroke();
  };
  screen=points.map(point=>({...point,x:x(point.stamp),y:point.value===null?null:y(point.value)}));

  context.lineWidth=1;
  context.textAlign='right';
  context.textBaseline='middle';
  context.fillStyle=muted;
  for(let value=0;value<=ceiling;value+=step){
   context.strokeStyle=value===0?muted:grid;
   line(left,y(value),right,y(value));
   context.fillText(tick(value),left-9,y(value));
  }
  context.strokeStyle=muted;
  line(left,top,left,bottom);
  context.textAlign='center';
  context.textBaseline='top';
  const labelCount=Math.max(2,Math.floor((right-left)/86));
  const labelStride=Math.max(1,Math.ceil((screen.length-1)/(labelCount-1)));
  let lastLabelRight=-Infinity;
  screen.forEach((point,index)=>{
   if(index%labelStride!==0&&index!==screen.length-1)return;
   const label=tickLabel(point);
   const half=context.measureText(label).width/2;
   const center=Math.min(width-half-2,Math.max(half+2,point.x));
   if(center-half<lastLabelRight+12)return;
   line(point.x,bottom,point.x,bottom+5);
   context.fillText(label,center,bottom+11);
   lastLabelRight=center+half;
  });

  if(target!==null){
   context.setLineDash([5,4]);
   line(left,y(target),right,y(target));
   context.setLineDash([]);
  }
  context.strokeStyle=accent;
  context.lineWidth=2.5;
  context.lineJoin='round';
  context.beginPath();
  let connected=false;
  for(const point of screen){
   if(point.y===null){connected=false;continue;}
   if(connected)context.lineTo(point.x,point.y);
   else context.moveTo(point.x,point.y);
   connected=true;
  }
  context.stroke();
  let lastDot=-Infinity;
  screen.forEach((point,index)=>{
   if(point.y===null||(index!==selected&&point.x-lastDot<11))return;
   context.fillStyle=index===selected?ink:accent;
   context.beginPath();context.arc(point.x,point.y,index===selected?5:3.5,0,Math.PI*2);context.fill();
   lastDot=point.x;
  });
 }

 function showPoint(){
  const point=points[selected];
  readout.textContent=point.label+' · '+format(point.value);
  draw();
 }
 function update(){
  const metric=select.selectedIndex;
  target=range?null:rows.at(-1).values[metric];
  points=range?timeline(rows,range,metric):rows.slice(0,-1).map((row,stamp)=>({
   label:row.label,stamp,value:row.values[metric],
  }));
  selected=points.length-1;
  benchmark.hidden=target===null;
  benchmark.textContent=target===null?'':'Target '+format(target);
  showPoint();
 }
 function selectPoint(index){
  if(index===selected)return;
  selected=index;
  showPoint();
 }
 function selectNearestPoint(event){
  const x=event.clientX-canvas.getBoundingClientRect().left;
  const nearest=screen.reduce((best,point,index)=>Math.abs(point.x-x)<Math.abs(screen[best].x-x)?index:best,0);
  selectPoint(nearest);
 }
 canvas.addEventListener('pointermove',event=>{
  if(event.pointerType!=='touch')selectNearestPoint(event);
 });
 canvas.addEventListener('click',selectNearestPoint);
 canvas.addEventListener('keydown',event=>{
  const offsets={ArrowLeft:-1,ArrowRight:1};
  if(!Object.hasOwn(offsets,event.key))return;
  event.preventDefault();
  selectPoint(Math.max(0,Math.min(points.length-1,selected+offsets[event.key])));
 });
 select.addEventListener('change',update);
 plot.hidden=false;
 chart.querySelector('[data-chart-fallback]').hidden=true;
 if(select.options.length>1)select.closest('label').hidden=false;
 update();
 new ResizeObserver(draw).observe(canvas);
 window.addEventListener('beforeprint',draw);
}
