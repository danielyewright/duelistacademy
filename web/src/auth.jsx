import React,{createContext,useContext,useEffect,useState,useCallback} from 'react';
const AuthContext=createContext({user:null,status:'guest',csrf:null});

async function request(path,{method='GET',body,csrf,signal}={}){
 let response;
 try{
  response=await fetch(`/api/v1${path}`,{method,credentials:'same-origin',signal,headers:{...(body?{'Content-Type':'application/json'}:{}),...(csrf?{'X-CSRF-Token':csrf}:{})},...(body?{body:JSON.stringify(body)}:{})});
 }catch(error){if(error.name==='AbortError')throw error;throw new Error('Cannot reach the account service. Please try again.')}
 const data=response.status===204?null:await response.json().catch(()=>null);
 if(!response.ok){
  const detail=typeof data?.detail==='string'?data.detail:Array.isArray(data?.detail)?data.detail[0]?.msg:null;
  const error=new Error(response.status===503?'The account service is not ready. Please try again shortly.':detail||'The request could not be completed.');error.status=response.status;throw error;
 }
 return data;
}
export function AuthProvider({children}){
 const [state,setState]=useState({user:null,status:'loading',csrf:null});
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  request('/auth/session',{signal:controller.signal}).then(data=>{if(active)setState({user:data.user,csrf:data.csrf_token,status:'signed-in'})}).catch(error=>{if(active)setState({user:null,csrf:null,status:error.status===401?'guest':'unavailable'})});
  return()=>{active=false;controller.abort()};
 },[]);
 async function authenticate(mode,body){const data=await request(`/auth/${mode}`,{method:'POST',body});setState({user:data.user,csrf:data.csrf_token,status:'signed-in'})}
 async function updateProfile(display_name){
  try{const user=await request('/me',{method:'PATCH',body:{display_name},csrf:state.csrf});setState(current=>({...current,user}));}
  catch(error){if(error.status===401)setState({user:null,csrf:null,status:'guest'});throw error}
 }
 async function logout(){
  try{await request('/auth/logout',{method:'POST',csrf:state.csrf})}
  catch(error){if(error.status!==401)throw error}
  setState({user:null,csrf:null,status:'guest'});
 }
 const apiRequest=useCallback(async(path,options={})=>{
  try{return await request(path,{...options,csrf:state.csrf})}
  catch(error){if(error.status===401)setState(current=>current.csrf===state.csrf?{user:null,csrf:null,status:'guest'}:current);throw error}
 },[state.csrf]);
 return <AuthContext.Provider value={{...state,authenticate,updateProfile,logout,apiRequest}}>{children}</AuthContext.Provider>
}
export function useAuth(){return useContext(AuthContext)}
