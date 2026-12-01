/** The full route audit preserves every original navigation/reload case.
 * Fast mode audits every route once at desktop and repeats reloads at every
 * viewport for each public page type and one detail in each collection.
 * The independent alignment suite still visits every route at five widths.
 */
export function routeAuditPlan(routes,products,exhaustive=true){
 if(!routes.length||new Set(routes).size!==routes.length)throw Error('Invalid public route inventory');
 const byRoute=new Map(products.map(product=>[product.previewRoute.replace(/\/$/,''),product.category]));
 const representative=new Set(routes.filter(route=>!route.startsWith('/product/preview/')));
 const categories=new Set();
 for(const route of routes.filter(route=>route.startsWith('/product/preview/'))){
  const category=byRoute.get(route);
  if(!category)throw Error('Missing detail route category: '+route);
  if(!categories.has(category)){categories.add(category);representative.add(route);}
 }
 return [1440,768,390].map(width=>({
  width,
  cases:routes.filter(route=>exhaustive||width===1440||representative.has(route)).map(route=>({route,reload:exhaustive||representative.has(route)})),
 }));
}
