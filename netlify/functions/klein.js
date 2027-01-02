import {normalizeKleinQuery,lookupKlein} from '../../public/klein-reference.js';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const respond=(statusCode,result)=>({statusCode,headers,body:JSON.stringify(result)});
export function createKleinHandler(fetcher=fetch){
  return async event=>{
    if(event.httpMethod!=='GET')return respond(405,{error:'Use GET.'});
    const word=normalizeKleinQuery(event.queryStringParameters?.word);
    if(!word)return respond(400,{error:'Enter one Hebrew word.'});
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8000);
    try {
      const result=await lookupKlein(word,{signal:controller.signal,fetcher});
      // The client gets only verified headword labels. No dictionary content,
      // upstream markup, arbitrary URL, or other personal data is returned.
      return respond(200,{headwords:result.entries.map(entry=>entry.headword),truncated:result.truncated});
    }catch{return respond(503,{error:'The live dictionary could not be reached.'});}
    finally{clearTimeout(timer);}
  };
}
export const handler=createKleinHandler();
