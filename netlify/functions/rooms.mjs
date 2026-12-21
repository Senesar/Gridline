import {getStore} from '@netlify/blobs';
import {rooms} from '../../server/api.mjs';
export const config={path:'/api/rooms'};
export default async request=>{
 const store=getStore({name:'gridline-rooms',consistency:'strong'});
 return rooms(request,{
  get:key=>store.getWithMetadata(key,{type:'json'}),
  create:async(key,value)=>(await store.setJSON(key,value,{onlyIfNew:true})).modified,
  update:async(key,etag,value)=>(await store.setJSON(key,value,{onlyIfMatch:etag})).modified
 },process.env.GRIDLINE_HOST_KEY)
}
