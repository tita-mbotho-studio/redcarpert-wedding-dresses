/** Use the locked browser on the existing runner before installing OS packages.
 * A successful browser/rendering probe is authoritative, not apt's generic
 * list of recommended packages for every language and browser use case.
 */
export async function provisionBrowser({installBrowser,probe,installDependencies,log=console.log}){
 await installBrowser();
 try{
  await probe();
  log('BROWSER_SETUP=existing-runtime');
  return 'existing-runtime';
 }catch(error){
  log('Initial browser runtime probe failed: '+error.message);
 }
 await installDependencies();
 // A failed installation or second probe must stop the release.
 await probe();
 log('BROWSER_SETUP=repaired-runtime');
 return 'repaired-runtime';
}
