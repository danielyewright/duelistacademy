import React,{useEffect,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,BookOpen,Check,ChevronRight,ExternalLink,FlaskConical,RotateCcw} from 'lucide-react';
import {lessons,questions,learningSources} from './data.js';
import {completeLesson,recordAttempt,getSkillSummary,attemptTotal} from './progress.js';
import {Button,ProgressBar,PageTitle} from './ui.jsx';

export function SkillEvidence({progress,go,compact=false}){
 const skills=getSkillSummary(progress);
 const review=skills.find(s=>s.status==='review');
 const next=review??skills.find(s=>s.status!=='practiced');
 return <section className={`skill-evidence ${compact?'compact':''}`} aria-label="Learning recommendations">
  <div className="section-heading"><div><p className="eyebrow">YOUR NEXT STEP</p><h2>{review?'Turn a missed concept into a better decision.':next?'Build evidence of understanding.':'You have practiced every foundation.'}</h2></div></div>
  <p className="muted">Based on your latest answer to each question. Lesson completion and demonstrated understanding are tracked separately.</p>
  <div className="skill-grid">{skills.map(s=><div className="skill-item" key={s.lessonId}>
   <span className="eyebrow">{s.skill}</span><h3>{s.title}</h3>
   <p>{s.tested?`${s.correct} of ${s.tested} practiced questions correct`:'Not assessed yet'}</p>
   <span className={`skill-status ${s.status}`}>{({review:'Needs review',practiced:'Practiced successfully',building:'Keep practicing',unassessed:'Ready to learn'})[s.status]}</span>
   <div className="skill-links"><button className="btn-text text-button" onClick={()=>go(`academy/${s.lessonId}`)}>{s.status==='review'?'Review':'Open'} lesson <BookOpen size={14}/></button><button className="btn-text text-button" onClick={()=>go(`training/${s.lessonId}`)}>Practice topic <ArrowUpRight size={14}/></button></div>
  </div>)}</div>
  {!compact&&<p className="muted">These sample exercises are learning evidence, not a competitive mastery rating.</p>}
 </section>
}
function QuickCheck({check}){
 const [choice,setChoice]=useState(null);const [submitted,setSubmitted]=useState(false);
 return <section className="quick-check" aria-label="Lesson quick check"><p className="eyebrow">CHECK YOUR UNDERSTANDING</p><fieldset><legend>{check.prompt}</legend>{check.options.map((option,i)=><label className="answer" key={option}><input className="radio" type="radio" name="lesson-check" checked={choice===i} disabled={submitted} onChange={()=>setChoice(i)}/><span>{option}</span></label>)}</fieldset>
  {submitted?<><div className="feedback" role="status"><strong>{choice===check.answer?'Exactly right.':'Read the distinction, then try again.'}</strong><p>{check.explanation}</p></div><button className="btn-text text-button" onClick={()=>{setSubmitted(false);setChoice(null)}}>Try the quick check again <RotateCcw size={14}/></button></>:<Button secondary disabled={choice===null} onClick={()=>setSubmitted(true)}>Check understanding</Button>}
 </section>
}
export function Academy({progress,setProgress,go,lessonId}){
 const selected=Math.max(0,lessons.findIndex(l=>l.id===lessonId));const lesson=lessons[selected];
 return <><PageTitle eyebrow="ACADEMY / ARCHETYPE STUDIES" title="Understand your engine" description="Learn the concept, work through an example, then put it into practice."/>
  <div className="alert notice">Sample Lunalight curriculum · Simplified scenarios · No current-format legality or optimal-combo claims</div>
  <div className="grid academy-layout"><section className="card panel lesson-list g-col-12 md:g-col-4"><p className="eyebrow">LUNALIGHT FOUNDATIONS</p><h2>Your learning path</h2><ProgressBar value={Math.round(progress.lessons.length/lessons.length*100)} label="Course completion"/>
   {lessons.map((l,i)=><button key={l.id} className={`lesson-select ${i===selected?'selected':''}`} aria-pressed={i===selected} onClick={()=>go(`academy/${l.id}`)}><span>{progress.lessons.includes(l.id)?<Check size={18}/>:String(i+1).padStart(2,'0')}</span><div><strong>{l.title}</strong><small>{l.duration} · {progress.lessons.includes(l.id)?'Completed':'Lesson'}</small></div><ChevronRight size={16}/></button>)}
   <button className="btn-text text-button" onClick={()=>go('training')}>Take the full assessment <ArrowRight size={16}/></button>
  </section><article className="card panel lesson-body g-col-12 md:g-col-8" key={lesson.id}>
   <p className="eyebrow">{lesson.eyebrow}</p><h2>{lesson.title}</h2><p>{lesson.body}</p>
   <section className="lesson-objectives"><h3>By the end, you can…</h3><ul>{lesson.objectives.map(o=><li key={o}>{o}</li>)}</ul></section>
   {lesson.steps.map(step=><section className="lesson-section" key={step.title}><h3>{step.title}</h3><p>{step.text}</p></section>)}
   <section className="worked-example"><p className="eyebrow">WORKED EXAMPLE</p><h3>The situation</h3><p>{lesson.example.situation}</p><h3>Reason it through</h3><p>{lesson.example.reasoning}</p><h3>Common mistake</h3><p>{lesson.example.pitfall}</p></section>
   <QuickCheck key={lesson.id} check={lesson.check}/>
   <div className="takeaway"><span className="eyebrow">TAKE THIS TO YOUR NEXT DUEL</span><p>{lesson.takeaway}</p></div>
   <div className="lesson-actions"><Button onClick={()=>{setProgress(p=>completeLesson(p,lesson.id));if(selected<lessons.length-1)go(`academy/${lessons[selected+1].id}`);else go('training')}}>{selected<lessons.length-1?'Mark complete & continue':'Complete & enter the Lab'} <ArrowRight size={16}/></Button><Button secondary onClick={()=>go(`training/${lesson.id}`)}>Practice {lesson.skill.toLowerCase()}</Button>{progress.lessons.includes(lesson.id)&&<span className="completed"><Check size={16}/> Completed</span>}</div>
   <details className="lesson-sources"><summary>Sources & scope</summary><p>Original educational summaries checked against official card text and Konami’s PSCT guidance. Assumptions are part of each exercise. These examples are not a full rules engine or a competitive deck guide.</p>{learningSources.map(s=><a key={s.url} className="source-link" href={s.url} target="_blank" rel="noreferrer">{s.title} <ExternalLink size={13}/></a>)}</details>
  </article></div>
 </>
}
export function Training({progress,setProgress,go,lessonId}){
 const items=lessonId?questions.filter(q=>q.lessonId===lessonId):questions;
 const topic=lessons.find(l=>l.id===lessonId);
 const [started,setStarted]=useState(false);const [index,setIndex]=useState(0);const [choice,setChoice]=useState(null);const [checked,setChecked]=useState(false);const [answers,setAnswers]=useState([]);const [finished,setFinished]=useState(false);const titleRef=useRef(null);
 useEffect(()=>{if(started)titleRef.current?.focus()},[index,finished,started]);
 const reset=()=>{setIndex(0);setChoice(null);setChecked(false);setAnswers([]);setFinished(false);setStarted(true)};
 const q=items[index];const score=answers.reduce((n,a,i)=>n+Number(a===items[i].answer),0);
 const missedLessons=[...new Set(items.filter((item,i)=>answers[i]!==item.answer).map(item=>item.lessonId))];
 const next=()=>{const updated=[...answers,choice];setAnswers(updated);if(index===items.length-1){setProgress(p=>recordAttempt(p,updated,items));setFinished(true)}else{setIndex(index+1);setChoice(null);setChecked(false)}};
 const latest=progress.attempts.at(-1);
 return <><PageTitle eyebrow="TRAINING LAB / GUIDED PRACTICE" title={topic?`Practice: ${topic.skill.toLowerCase()}`:'Make the next decision'} description="Practice the reasoning. Bring it to the table."/><div className="alert notice">Sample assessment · Assumptions are stated for each scenario · Not a duel simulator</div>
  {!started?<><section className="card panel training-start"><span className="lab-symbol"><FlaskConical size={30}/></span><p className="eyebrow">LUNALIGHT / {topic?'FOCUSED PRACTICE':'FOUNDATIONS CHECK'}</p><h2>{topic?topic.title:<>From knowing a card<br/>to understanding a play.</>}</h2><p>{topic?'Two decisions focused on this topic. Use the explanations to check your reasoning, then revisit the lesson if you need a refresher.':'Six decisions across engine roles, costs and resource planning. Commit to an answer, learn from the explanation, then review the specific concepts you missed.'}</p><div className="training-facts"><span>{items.length} questions</span><span>No time pressure</span><span>Choice-specific feedback</span></div><Button onClick={reset}>Start assessment <ArrowRight size={17}/></Button>{latest&&<p className="muted">Last session: {latest.score}/{attemptTotal(latest)} · {progress.attempts.length} completed sessions</p>}{topic&&<button className="btn-text text-button" onClick={()=>go('training')}>Switch to full assessment <ArrowRight size={15}/></button>}</section><SkillEvidence progress={progress} go={go}/></>
  :finished?<section className="card panel results"><p className="eyebrow">SESSION COMPLETE / {topic?'FOCUSED PRACTICE':'FOUNDATIONS'}</p><h2 ref={titleRef} tabIndex={-1}>{score===items.length?'A clearer understanding.':'Every decision is a lesson.'}</h2><div className="result-score">{score}<span>/ {items.length}</span></div><p>{score===items.length?'You connected these concepts to the decisions they create. Try the full assessment or revisit another topic to keep building.':'Your next step is specific: review the linked lessons below, then practice those topics again.'}</p>
   {missedLessons.length>0&&<section className="review-plan" aria-label="Recommended lesson review"><p className="eyebrow">RECOMMENDED REVIEW</p>{missedLessons.map(id=>{const lesson=lessons.find(l=>l.id===id);return <div className="review-plan-row" key={id}><div><h3>{lesson.title}</h3><p>{lesson.skill}</p></div><Button secondary onClick={()=>go(`academy/${id}`)}>Review {lesson.skill.toLowerCase()} <ArrowRight size={15}/></Button></div>})}</section>}
   <div className="review-list">{items.map((item,i)=><div key={item.id}><span className={answers[i]===item.answer?'completed':'muted'}>{answers[i]===item.answer?'✓ Correct':'↗ Review'} · {item.skill}</span><h3>{item.title}</h3><p>Your answer: {item.options[answers[i]]}</p>{answers[i]!==item.answer&&<p><strong>Correct answer:</strong> {item.options[item.answer]}</p>}<p>{item.explanation}</p>{answers[i]!==item.answer&&<button className="btn-text text-button" onClick={()=>go(`academy/${item.lessonId}`)}>Review the related lesson <BookOpen size={14}/></button>}</div>)}</div>
   <div className="lesson-actions"><Button onClick={reset}><RotateCcw size={16}/> Practice again</Button>{missedLessons.length>0&&<Button secondary onClick={()=>go(`training/${missedLessons[0]}`)}>Practice your first review topic</Button>}<Button secondary onClick={()=>go('academy')}>Review lessons</Button></div><p className="muted" role="status">This session is recorded in your local profile.</p>
  </section>
  :<section className="card panel question-panel"><div className="question-top"><span className="eyebrow">DECISION {String(index+1).padStart(2,'0')} / {String(items.length).padStart(2,'0')}</span><span className="badge pill">{q.skill}</span></div><ProgressBar value={Math.round(index/items.length*100)} label="Assessment completion"/><h2 ref={titleRef} tabIndex={-1}>{q.title}</h2><div className="scenario"><span className="eyebrow">THE SITUATION</span><p>{q.context}</p></div><fieldset><legend>{q.prompt}</legend>{q.options.map((option,i)=><label className={`answer ${choice===i?'chosen':''} ${checked&&i===q.answer?'correct':''}`} key={option}><input className="radio" type="radio" name={`question-${q.id}`} checked={choice===i} disabled={checked} onChange={()=>setChoice(i)}/><span className="answer-letter">{'ABC'[i]}</span><span>{option}</span>{checked&&i===q.answer&&<Check size={18}/>}</label>)}</fieldset>
   {checked&&<div className={`feedback ${choice===q.answer?'success':''}`} role="status"><strong>{choice===q.answer?'Exactly right.':'A useful distinction to learn.'}</strong>{choice!==q.answer&&<p>{q.wrongFeedback?.[choice]}</p>}<p>{q.explanation}</p><p className="feedback-link">Related lesson: {lessons.find(l=>l.id===q.lessonId).title}</p></div>}
   <div className="lesson-actions">{checked?<Button onClick={next}>{index===items.length-1?'See your results':'Next decision'} <ArrowRight size={16}/></Button>:<Button disabled={choice===null} onClick={()=>setChecked(true)}>Check answer <ArrowRight size={16}/></Button>}<span className="muted">{checked?'Read the explanation, then continue.':'Choose an answer to continue.'}</span></div>
  </section>}
 </>
}
