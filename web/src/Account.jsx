import React,{useEffect,useState} from 'react';
import {ArrowRight,Check,LogOut} from 'lucide-react';
import {Button,PageTitle} from './ui.jsx';
import {useAuth} from './auth.jsx';

export function AccountSummary({go}){
 const {user}=useAuth();
 return <div className="alert notice account-summary"><span>{user?`Signed in as ${user.display_name}. Learning history below is saved to your account.`:'Your learning history below is guest practice saved on this browser.'}</span><button className="btn-text text-button" onClick={()=>go('account')}>{user?'Manage account':'Sign in or create account'} <ArrowRight size={14}/></button></div>
}
export default function Account(){
 const auth=useAuth();
 const [mode,setMode]=useState('login');const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [name,setName]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [saved,setSaved]=useState(false);
 useEffect(()=>{setName(auth.user?.display_name??'');setPassword('');setSaved(false)},[auth.user?.id]);
 async function submit(event){
  event.preventDefault();setBusy(true);setError('');setSaved(false);
  try{
   if(auth.user){await auth.updateProfile(name.trim());setSaved(true)}
   else{await auth.authenticate(mode,{email,password,...(mode==='register'?{display_name:name.trim()}: {})});setPassword('')}
  }catch(problem){setError(problem.message)}finally{setBusy(false)}
 }
 async function logout(){setBusy(true);setError('');try{await auth.logout();setMode('login');setPassword('');setSaved(false)}catch(problem){setError(problem.message)}finally{setBusy(false)}}
 return <><PageTitle eyebrow="YOUR ACCOUNT" title={auth.user?'A place to keep building':'Keep your identity with you'} description={auth.user?'Your account profile is saved on the development server.':'Create an account or sign in to Duelist Academy.'}/>
  <div className="alert notice">{auth.user?'Your lesson progress and training sessions are saved to this account. Guest practice remains separate.':'Sign in to save lesson progress and training sessions to your account. Guest practice stays on this browser.'}</div>
  <section className="card panel account-panel">
   {auth.status==='loading'?<p role="status">Checking your session…</p>:auth.user?<>
    <p className="eyebrow">SIGNED IN</p><h2>Your account profile</h2><p className="account-email">{auth.user.email}</p>
    <form onSubmit={submit}><label className="form-label field-label" htmlFor="account-name">Account display name</label><input id="account-name" className="form-control text-input" value={name} maxLength={50} required autoComplete="nickname" onChange={e=>{setName(e.target.value);setSaved(false)}}/><Button type="submit" disabled={busy||!name.trim()}>{busy?'Saving…':'Save account profile'} <Check size={16}/></Button></form>
    {saved&&<p className="completed account-feedback" role="status">Account profile saved to the server.</p>}
    <div className="account-logout"><Button secondary disabled={busy} onClick={logout}><LogOut size={16}/> Sign out</Button></div>
   </>:<>
    <div className="account-mode" role="group" aria-label="Account action"><button className={`btn-outline button ${mode==='login'?'theme-primary':'theme-secondary'}`} aria-pressed={mode==='login'} onClick={()=>{setMode('login');setError('');setPassword('')}}>Sign in</button><button className={`btn-outline button ${mode==='register'?'theme-primary':'theme-secondary'}`} aria-pressed={mode==='register'} onClick={()=>{setMode('register');setError('');setPassword('')}}>Create account</button></div>
    <h2>{mode==='register'?'Start with an account.':'Welcome back.'}</h2>
    {auth.status==='unavailable'&&<p className="muted">The account service is currently unavailable. You can try again below or continue guest practice.</p>}
    <form onSubmit={submit}>
     {mode==='register'&&<><label className="form-label field-label" htmlFor="account-name">Account display name</label><input id="account-name" className="form-control text-input" value={name} required maxLength={50} autoComplete="nickname" onChange={e=>setName(e.target.value)}/></>}
     <label className="form-label field-label" htmlFor="account-email">Email address</label><input id="account-email" className="form-control text-input" type="email" value={email} maxLength={320} autoComplete="username" required onChange={e=>setEmail(e.target.value)}/>
     <label className="form-label field-label" htmlFor="account-password">Password</label><input id="account-password" className="form-control text-input" type="password" value={password} minLength={12} maxLength={128} autoComplete={mode==='register'?'new-password':'current-password'} required onChange={e=>setPassword(e.target.value)}/>
     <p className="muted">Use 12–128 characters. Email verification and password recovery are not available yet.</p>
     <Button type="submit" disabled={busy||!(mode!=='register'||name.trim())}>{busy?'Please wait…':mode==='register'?'Create your account':'Sign in to your account'} <ArrowRight size={16}/></Button>
    </form>
   </>}
   {error&&<div className="alert notice account-feedback" role="alert">{error}</div>}
  </section>
 </>
}
