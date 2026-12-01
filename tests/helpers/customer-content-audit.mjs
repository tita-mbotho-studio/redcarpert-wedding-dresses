export const banned=/\b(?:inspiration|inspirational|illustrative|demonstration|provisional|not confirmed|stock photos?|example (?:sale |rental )?prices?|sample (?:dress|photo|imagery))\b/i;
export const visible=(html)=>html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
  .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi,' ')
  .replace(/<[^>]*>/g,' ')
  .replace(/\s+/g,' ');
