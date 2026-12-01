export const OWNER_ID=218141638;
const sha=/^[a-f0-9]{40}$/;
const id=/^[1-9]\d{0,19}$/;
export function validateManualRequest(source,candidateRun=''){
 if(!sha.test(source)||candidateRun!==''&&!id.test(candidateRun))throw Error('Invalid manual release request');
 return {source,candidateRun};
}
/** Only GitHub's actual current main ref can publish. Explicit manual
 * dispatch is owner-only; normal main pushes (including merges) may repeat.
 */
export function authorizeMainRelease(context){
 if(context.ref!=='refs/heads/main'||context.main!==context.source||context.checkout!==context.source)
  throw Error('Release must target the checked-out current main commit');
 if(context.event==='push')return validateManualRequest(context.source);
 if(context.event==='workflow_dispatch'&&Number(context.actorId)===OWNER_ID&&context.triggeringActor==='tita-mbotho-studio')
  return validateManualRequest(context.source,context.candidateRun??'');
 throw Error('Unsupported or unauthorized deployment event');
}
