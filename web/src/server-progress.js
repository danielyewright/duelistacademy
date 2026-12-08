import {useCallback,useEffect,useRef,useState} from 'react';
import {useAuth} from './auth.jsx';
export function useServerProgress(){
 const {user,apiRequest}=useAuth();
 const userId=user?.id;
 const active=useRef(userId);active.current=userId;
 const [state,setState]=useState({owner:null,data:null,error:''});
 const refresh=useCallback(async()=>{
  if(!userId)return;
  try{
   const data=await apiRequest('/me/progress');
   if(data.user_id!==userId)throw new Error('Your signed-in account has changed. Reload to continue.');
   if(active.current===userId)setState({owner:userId,data,error:''});
   return data;
  }catch(error){
   if(active.current===userId)setState(old=>({owner:userId,data:old.owner===userId?old.data:null,error:error.message}));
   throw error;
  }
 },[userId,apiRequest]);
 useEffect(()=>{
  active.current=userId;
  if(userId)refresh().catch(()=>{});else setState({owner:null,data:null,error:''});
  return()=>{if(active.current===userId)active.current=undefined};
 },[userId,refresh]);
 const owned=state.owner===userId;
 return {progress:owned?state.data:null,error:owned?state.error:'',loading:!!userId&&!(owned&&state.data),refresh};
}
