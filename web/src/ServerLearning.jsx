import React,{useEffect,useRef,useState} from 'react';
import {ArrowRight,BookOpen,Check,ChevronRight,ExternalLink,FlaskConical,RotateCcw} from 'lucide-react';
import {useAuth} from './auth.jsx';
import {Button,ProgressBar,PageTitle} from './ui.jsx';
import {SkillEvidence} from './Learning.jsx';
import {learningSources} from './data.js';
const course='lunalight-foundations';

function ServerQuickCheck({lesson,api}){
 const [choice,setChoice]=useState(null);const [feedback,setFeedback]=useState(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 async function check(){setBusy(true);setError('');try{setFeedback(await api(`/me/lesson-checks/${lesson.id}`,{method:'POST',body:{course_id:course,version:lesson.version,choice}}))}catch(problem){setError(problem.message)}finally{setBusy(false)}}
 return <section className="quick-check" aria-label="Lesson quick check"><p className="eyebrow">CHECK YOUR UNDERSTANDING</p><fieldset><legend>{lesson.quickCheck.prompt}</legend>{lesson.quickCheck.options.map((option,i)=><label className="answer" key={option}><input className="radio" type="radio" name="lesson-check" checked={choice===i} disabled={busy||!!feedback} onChange={()=>setChoice(i)}/><span>{option}</span></label>)}</fieldset>
  {feedback?<><div className="feedback" role="status"><strong>{feedback.correct?'Exactly right.':'Read the distinction, then try again.'}</strong><p>{feedback.explanation}</p></div><button className="btn-text text-button" onClick={()=>{setFeedback(null);setChoice(null)}}>Try the quick check again <RotateCcw size={14}/></button></>:<Button secondary disabled={choice===null||busy} onClick={check}>{busy?'Checking…':'Check understanding'}</Button>}{error&&<p className="alert notice" role="alert">{error}</p>}
 </section>
}
export function AccountAcademy({progress,refresh,go,lessonId}){
 const {apiRequest}=useAuth();const catalog=progress.course.lessons;
 const selected=Math.max(0,catalog.findIndex(l=>l.id===lessonId));const id=catalog[selected].id;
 const [lesson,setLesson]=useState(null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;setLesson(null);setError('');
  apiRequest(`/courses/${course}/lessons/${id}`).then(data=>{if(active)setLesson(data)}).catch(problem=>{if(active)setError(problem.message)});
  return()=>{active=false};
 },[id,apiRequest,retry]);
 async function complete(){
  setBusy(true);setError('');
  try{await apiRequest(`/me/lesson-completions/${id}`,{method:'PUT',body:{course_id:course,version:lesson.version}});await refresh();go(selected<catalog.length-1?`academy/${catalog[selected+1].id}`:'training')}
  catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 return <><PageTitle eyebrow="ACADEMY / ARCHETYPE STUDIES" title="Understand your engine" description="Learn the concept, work through an example, then put it into practice."/><div className="alert notice">Sample curriculum · Lesson completion is saved to your account · Quick checks are practice, not graded sessions</div>
  <div className="grid academy-layout"><section className="card panel lesson-list g-col-12 md:g-col-4"><p className="eyebrow">LUNALIGHT FOUNDATIONS</p><h2>Your learning path</h2><ProgressBar value={Math.round(progress.lessons.length/catalog.length*100)} label="Course completion"/>{catalog.map((item,i)=><button className={`lesson-select ${item.id===id?'selected':''}`} key={item.id} aria-pressed={item.id===id} onClick={()=>go(`academy/${item.id}`)}><span>{progress.lessons.includes(item.id)?<Check size={18}/>:String(i+1).padStart(2,'0')}</span><div><strong>{item.title}</strong><small>{item.duration} · {progress.lessons.includes(item.id)?'Completed':'Lesson'}</small></div><ChevronRight size={16}/></button>)}<button className="btn-text text-button" onClick={()=>go('training')}>Take the full assessment <ArrowRight size={16}/></button></section>
   <article className="card panel lesson-body g-col-12 md:g-col-8">{lesson?<><p className="eyebrow">{lesson.eyebrow}</p><h2>{lesson.title}</h2><p>{lesson.body}</p><section className="lesson-objectives"><h3>By the end, you can…</h3><ul>{lesson.objectives.map(o=><li key={o}>{o}</li>)}</ul></section>{lesson.steps.map(step=><section className="lesson-section" key={step.title}><h3>{step.title}</h3><p>{step.text}</p></section>)}<section className="worked-example"><p className="eyebrow">WORKED EXAMPLE</p><h3>The situation</h3><p>{lesson.example.situation}</p><h3>Reason it through</h3><p>{lesson.example.reasoning}</p><h3>Common mistake</h3><p>{lesson.example.pitfall}</p></section><ServerQuickCheck key={`${lesson.id}-${lesson.version}`} lesson={lesson} api={apiRequest}/><div className="takeaway"><span className="eyebrow">TAKE THIS TO YOUR NEXT DUEL</span><p>{lesson.takeaway}</p></div><div className="lesson-actions"><Button disabled={busy} onClick={complete}>{busy?'Saving…':selected<catalog.length-1?'Mark complete & continue':'Complete & enter the Lab'} <ArrowRight size={16}/></Button><Button secondary onClick={()=>go(`training/${id}`)}>Practice {lesson.skill.toLowerCase()}</Button>{progress.lessons.includes(id)&&<span className="completed"><Check size={16}/> Completed</span>}</div><details className="lesson-sources"><summary>Sources & scope</summary><p>Sample educational summaries with explicit assumptions, not a duel simulator or current-format deck guide.</p>{learningSources.map(s=><a key={s.url} className="source-link" href={s.url} target="_blank" rel="noreferrer">{s.title} <ExternalLink size={13}/></a>)}</details></>:!error&&<p role="status">Loading your lesson…</p>}
    {error&&<div className="alert notice" role="alert">{error}<button className="btn-text text-button" onClick={()=>setRetry(n=>n+1)}>Reload lesson</button></div>}
   </article>
  </div>
 </>
}
export function AccountTraining({progress,refresh,go,lessonId}){
 const {apiRequest}=useAuth();const topic=progress.course.lessons.find(l=>l.id===lessonId);
 const [session,setSession]=useState(null);const [feedback,setFeedback]=useState(null);const [choice,setChoice]=useState(null);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const requestId=useRef(crypto.randomUUID());const title=useRef(null);const [forceNew,setForceNew]=useState(false);
 const active=!forceNew&&progress.active_sessions.find(s=>(s.lesson_id??null)===(lessonId??null));
 useEffect(()=>{title.current?.focus()},[session?.answered,session?.status,feedback]);
 async function begin(){
  setBusy(true);setError('');
  try{const result=active?await apiRequest(`/assessment-sessions/${active.id}`):await apiRequest('/assessment-sessions',{method:'POST',body:{course_id:course,lesson_id:lessonId??null,request_id:requestId.current}});setSession(result);setChoice(null);setFeedback(null);refresh().catch(()=>{})}
  catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 async function answer(){
  setBusy(true);setError('');const question=session.next_question;
  try{const result=await apiRequest(`/assessment-sessions/${session.id}/answers`,{method:'POST',body:{question_id:question.question_id,choice}});setSession(result);setFeedback(result.responses.find(r=>r.question.question_id===question.question_id))}
  catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 async function finish(){
  setBusy(true);setError('');
  try{const result=await apiRequest(`/assessment-sessions/${session.id}/complete`,{method:'POST'});setSession(result);setFeedback(null);await refresh()}
  catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 const q=feedback?.question??session?.next_question;
 const missed=session?.responses.filter(r=>!r.correct)??[];
 const missedLessons=[...new Set(missed.map(r=>r.question.lessonId))];
 return <><PageTitle eyebrow="TRAINING LAB / ACCOUNT PRACTICE" title={topic?`Practice: ${topic.skill.toLowerCase()}`:'Make the next decision'} description="Practice the reasoning. Bring it to the table."/><div className="alert notice">Sample assessment · Answers are saved as you submit · Unfinished sessions can be resumed</div>{session&&session.version!==progress.course.version&&<div className="alert notice">This session uses an earlier lesson set. Your result will be saved; practice the current lessons for updated recommendations.</div>}
  {error&&<div className="alert notice" role="alert">{error}</div>}
  {!session?<><section className="card panel training-start"><span className="lab-symbol"><FlaskConical size={30}/></span><p className="eyebrow">LUNALIGHT / {topic?'FOCUSED PRACTICE':'FOUNDATIONS CHECK'}</p><h2>{topic?topic.title:<>From knowing a card<br/>to understanding a play.</>}</h2><p>{active?`${active.answered} of ${active.total} answers are already saved. Continue where you left off.`:'Commit to each answer, learn from the explanation and review the concepts you missed. Your completed session will be saved to your account.'}</p><div className="training-facts"><span>{active?.total??(topic?2:6)} questions</span><span>No time pressure</span><span>Explanations included</span></div><Button disabled={busy} onClick={begin}>{busy?'Opening…':active?'Resume assessment':'Start assessment'} <ArrowRight size={17}/></Button>{topic&&<button className="btn-text text-button" onClick={()=>go('training')}>Switch to full assessment <ArrowRight size={15}/></button>}</section><SkillEvidence progress={progress} go={go}/></>
  :session.status==='completed'?<section className="card panel results"><p className="eyebrow">SESSION COMPLETE / {session.lesson_id?'FOCUSED PRACTICE':'FOUNDATIONS'}</p><h2 ref={title} tabIndex={-1}>{session.score===session.total?'A clearer understanding.':'Every decision is a lesson.'}</h2><div className="result-score">{session.score}<span>/ {session.total}</span></div><p>Your answers and score are saved to your account.</p>{missedLessons.length>0&&<section className="review-plan" aria-label="Recommended lesson review"><p className="eyebrow">RECOMMENDED REVIEW</p>{missedLessons.map(id=><div className="review-plan-row" key={id}><h3>{progress.course.lessons.find(l=>l.id===id)?.title??id}</h3><Button secondary onClick={()=>go(`academy/${id}`)}>Review {progress.course.lessons.find(l=>l.id===id)?.skill.toLowerCase()??'lesson'} <ArrowRight size={15}/></Button></div>)}</section>}<div className="review-list">{session.responses.map(r=><div key={r.question.id}><span className={r.correct?'completed':'muted'}>{r.correct?'✓ Correct':'↗ Review'} · {r.question.skill}</span><h3>{r.question.title}</h3><p>Your answer: {r.question.options[r.choice]}</p>{!r.correct&&<p><strong>Correct answer:</strong> {r.question.options[r.correct_choice]}</p>}<p>{r.explanation}</p>{!r.correct&&<button className="btn-text text-button" onClick={()=>go(`academy/${r.question.lessonId}`)}>Review the related lesson <BookOpen size={14}/></button>}</div>)}</div><div className="lesson-actions"><Button onClick={()=>{requestId.current=crypto.randomUUID();setForceNew(true);setSession(null);setChoice(null);setFeedback(null);setError('')}}><RotateCcw size={16}/> Practice again</Button>{missedLessons.length>0&&<Button secondary onClick={()=>go(`training/${missedLessons[0]}`)}>Practice your first review topic</Button>}<Button secondary onClick={()=>go('academy')}>Review lessons</Button></div><p className="muted" role="status">This session is recorded in your account profile.</p></section>
  :q?<section className="card panel question-panel"><div className="question-top"><span className="eyebrow">DECISION {String(feedback?session.answered:session.answered+1).padStart(2,'0')} / {String(session.total).padStart(2,'0')}</span><span className="badge pill">{q.skill}</span></div><ProgressBar value={Math.round(session.answered/session.total*100)} label="Assessment completion"/><h2 ref={title} tabIndex={-1}>{q.title}</h2><div className="scenario"><span className="eyebrow">THE SITUATION</span><p>{q.context}</p></div><fieldset><legend>{q.prompt}</legend>{q.options.map((option,i)=><label className={`answer ${choice===i?'chosen':''} ${feedback&&i===feedback.correct_choice?'correct':''}`} key={option}><input className="radio" type="radio" name="account-question" disabled={busy||!!feedback} checked={choice===i} onChange={()=>setChoice(i)}/><span className="answer-letter">{'ABC'[i]}</span><span>{option}</span>{feedback&&i===feedback.correct_choice&&<Check size={18}/>}</label>)}</fieldset>{feedback&&<div className={`feedback ${feedback.correct?'success':''}`} role="status"><strong>{feedback.correct?'Exactly right.':'A useful distinction to learn.'}</strong>{feedback.wrong_feedback&&<p>{feedback.wrong_feedback}</p>}<p>{feedback.explanation}</p></div>}<div className="lesson-actions">{feedback?<Button disabled={busy} onClick={session.next_question?()=>{setFeedback(null);setChoice(null)}:finish}>{busy?'Saving…':session.next_question?'Next decision':'See your results'} <ArrowRight size={16}/></Button>:<Button disabled={choice===null||busy} onClick={answer}>{busy?'Saving answer…':'Check answer'} <ArrowRight size={16}/></Button>}</div></section>
  :<section className="card panel"><h2 ref={title} tabIndex={-1}>All your answers are saved.</h2><p>Finish this session to record your result.</p><Button disabled={busy} onClick={finish}>{busy?'Saving…':'See your results'}</Button></section>}
 </>
}
