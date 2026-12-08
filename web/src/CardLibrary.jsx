import React,{useEffect,useState} from 'react';
import {ChevronRight,ExternalLink,Search,X} from 'lucide-react';
import {cards,sourceUrl} from './data.js';
import {Button,PageTitle} from './ui.jsx';

export default function CardLibrary(){
 const [query,setQuery]=useState('');
 const [type,setType]=useState('All');
 const [selected,setSelected]=useState(null);
 const [retry,setRetry]=useState(0);
 const [remote,setRemote]=useState({status:'loading',items:[],total:0});
 useEffect(()=>{
  let active=true;
  const controller=new AbortController();
  setRemote({status:'loading',items:[],total:0});
  setSelected(null);
  const timer=setTimeout(async()=>{
   const timeout=setTimeout(()=>controller.abort(),5000);
   try{
    const params=new URLSearchParams({q:query.trim(),limit:'100'});
    if(type!=='All')params.set('type',type);
    const response=await fetch(`/api/v1/cards?${params}`,{signal:controller.signal});
    if(!response.ok)throw new Error('Card API unavailable');
    const data=await response.json();
    if(!Array.isArray(data.items)||!Number.isInteger(data.total)||data.items.some(c=>typeof c.id!=='string'||typeof c.name!=='string'))throw new Error('Invalid card response');
    if(active)setRemote({status:'ready',items:data.items,total:data.total});
   }catch{
    if(active)setRemote({status:'unavailable',items:[],total:0});
   }finally{clearTimeout(timeout)}
  },200);
  return()=>{active=false;clearTimeout(timer);controller.abort()};
 },[query,type,retry]);
 const local=cards.filter(c=>c.name.toLowerCase().includes(query.toLowerCase().trim())&&(type==='All'||c.kind===type));
 const matches=remote.status==='ready'?remote.items:local;
 const total=remote.status==='ready'?remote.total:matches.length;
 return <><PageTitle eyebrow="CARD LIBRARY / LEARNING REFERENCES" title="Read with intention" description="Connect each card to its role in your learning path."/>
  <div className="alert notice card-source"><span>{remote.status==='ready'?'Database-backed sample library':remote.status==='loading'?'Connecting to the API · Showing bundled sample cards':'API unavailable · Showing bundled sample cards'} · Educational summaries, not complete or live card text</span>{remote.status==='unavailable'&&<button className="btn-text text-button" onClick={()=>setRetry(n=>n+1)}>Retry API</button>}</div>
  <div className="search-controls"><label className="search-input"><Search size={20}/><span className="visually-hidden">Search cards</span><input className="form-control" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by card name…"/>{query&&<button className="btn-icon icon-button" onClick={()=>setQuery('')} aria-label="Clear search"><X size={16}/></button>}</label><label className="filter-label">Type <select className="form-control form-control-caret" value={type} onChange={e=>setType(e.target.value)}><option>All</option><option>Monster</option><option>Spell</option></select></label></div>
  <p className="muted" role="status">{total} {total===1?'card':'cards'} found{matches.length<total?` · Showing first ${matches.length}`:''}</p>
  <div className="grid card-layout"><div className="card-results g-col-12 lg:g-col-7">{matches.map(c=><button key={c.id} className={`card-row ${selected?.id===c.id?'selected':''}`} onClick={()=>setSelected(c)} aria-pressed={selected?.id===c.id}><span className={`card-glyph ${c.kind.toLowerCase()}`} aria-hidden="true">{c.kind==='Spell'?'S':'M'}</span><span><strong>{c.name}</strong><small>{c.role}</small></span><ChevronRight size={18}/></button>)}{!matches.length&&<div className="card panel empty-state"><h2>No matches in the sample library.</h2><p>Try “Lunalight” or switch the card type.</p><Button secondary onClick={()=>{setQuery('');setType('All')}}>Clear filters</Button></div>}</div>
   <aside className="card panel card-detail g-col-12 lg:g-col-5">{selected?<><p className="eyebrow">EDUCATIONAL CARD SUMMARY</p><h2>{selected.name}</h2><span className="badge pill">{selected.attribute} · {selected.kind}</span><p>{selected.description}</p><div className="takeaway"><span className="eyebrow">WHAT TO NOTICE</span><p>{selected.tip}</p></div><a className="source-link" href={sourceUrl} target="_blank" rel="noreferrer">Open official card database <ExternalLink size={15}/></a></>:<><Search size={27} className="blue"/><h2>Look closer.</h2><p>Select a card to explore its role and a key learning point.</p><p className="muted">No card artwork is used in this prototype.</p></>}</aside>
  </div>
 </>
}
