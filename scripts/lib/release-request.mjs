export const OWNER_ID=218141638;
const sha=/^[a-f0-9]{40}$/;
const id=/^[1-9]\d{0,19}$/;
export function parseReleaseRequest(body,kind){
 if(typeof body!=='string'||!['verify','deploy'].includes(kind))throw Error('Invalid release request');
 const pattern=kind==='verify'?/^\/verify-redcarpert ([a-f0-9]{40})$/:/^\/deploy-redcarpert ([a-f0-9]{40})(?: ([1-9]\d{0,19}))?$/;
 const match=pattern.exec(body.trim());
 if(!match)throw Error('Invalid explicit '+kind+' command');
 return {source:match[1],candidateRun:match[2]??''};
}
export function authorizeComment(event,context,pr,kind){
 if(!event||event.action!=='created'||event.comment?.user?.id!==OWNER_ID||
    Number(context.actorId)!==OWNER_ID||String(context.attempt)!=='1'||
    !event.issue?.pull_request||event.repository?.full_name!==context.repository||
    pr?.base?.repo?.full_name!==context.repository||pr?.base?.ref!=='main'||
    pr?.head?.repo?.full_name!==context.repository||
    pr.number!==event.issue.number)throw Error('Unauthorized release request');
 const request=parseReleaseRequest(event.comment.body,kind);
 if(kind==='verify'){
  if(pr.state!=='open'||pr.head.sha!==request.source)throw Error('Stale or closed verification request');
 }else{
  if(!pr.merged||pr.merge_commit_sha!==request.source||context.main!==request.source)throw Error('Deployment must target the current approved merge');
 }
 return request;
}
export function validateManualRequest(source,candidateRun=''){
 if(!sha.test(source)||candidateRun!==''&&!id.test(candidateRun))throw Error('Invalid manual release request');
 return {source,candidateRun};
}
