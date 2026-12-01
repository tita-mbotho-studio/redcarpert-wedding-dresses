/** Conservative opt-in development selection. Unknown/empty changes, source,
 * configuration, catalogue, assets and tests always require full regression.
 * Reviews-only data changes and documentation can use representative mode,
 * which still executes every browser script and the full alignment matrix.
 */
export function modeForChanges(changes){
 if(!Array.isArray(changes)||!changes.length)return 'full';
 return changes.every(file=>file==='src/data/client-reviews.json'||/^docs\/[\w./-]+\.md$/.test(file)&&!file.includes('..'))?'fast':'full';
}
