import {getStore} from '@netlify/blobs';
export const config={schedule:'15 * * * *'};
export default async()=>{
 const store=getStore({name:'gridline-rooms',consistency:'strong'});
 const {blobs}=await store.list();
 for(const {key} of blobs){
  const room=await store.get(key,{type:'json'});
  if(room&&room.expires<=Date.now())await store.delete(key)
 }
}
