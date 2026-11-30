import type { DocumentElement, DocumentNode } from "../types/site.ts";
import source from "../data/client-reviews.json" with { type: "json" };
import demoSource from "../data/demo-reviews.json" with { type: "json" };

export const REVIEWS_PAGE_SIZE = 9;
export interface CustomerReview {
  id: string;
  customerName: string;
  rating: number;
  review: string;
  date: string;
  permissionToPublish: true;
  dressName?: string;
}

function requiredText(value: unknown, field: string, limit: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit)
    throw new Error("Customer review: invalid " + field);
  return value.trim();
}

/** This file contains only approved public content. Never store private submissions. */
export function parseCustomerReviews(input: unknown): CustomerReview[] {
  if (!Array.isArray(input)) throw new Error("Customer reviews must be an array");
  const ids = new Set<string>();
  return input.map((entry: unknown) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error("Invalid customer review");
    const value = entry as Record<string, unknown>;
    const id = requiredText(value.id, "id", 80);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id)) throw new Error("Duplicate or invalid review id: " + id);
    ids.add(id);
    const rating = value.rating;
    if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5)
      throw new Error("Invalid review rating: " + id);
    const date = requiredText(value.date, "date", 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10) !== date) throw new Error("Invalid review date: " + id);
    if (value.permissionToPublish !== true) throw new Error("Missing publication permission: " + id);
    return {
      id, customerName: requiredText(value.customerName, "customer name", 100),
      rating, review: requiredText(value.review, "review text", 2000), date,
      permissionToPublish: true as const,
      ...(value.dressName === undefined ? {} : {dressName:requiredText(value.dressName,"dress name",100)}),
    };
  }).sort((a,b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
export const customerReviews = parseCustomerReviews(source);
export const demonstrationReviews = parseCustomerReviews(demoSource);
if(customerReviews.some(r=>r.id.startsWith("demo-"))) throw new Error("Demonstration reviews cannot enter published data");
export function reviewSummary(reviews: readonly CustomerReview[]) {
  return {count: reviews.length, average: reviews.length ? reviews.reduce((sum,r)=>sum+r.rating,0)/reviews.length : null};
}
const node = (tag:string,attrs:Record<string,string>={},children:DocumentNode[]=[]):DocumentElement=>({tag,attrs,children});
function stars(rating:number) {
  return node("span",{class:"redcarpert-review-stars",role:"img","aria-label":rating+" out of 5 stars"},Array.from({length:5},(_,i)=>node("i",{class:(i<Math.round(rating)?"fa-solid":"fa-regular")+" fa-star","aria-hidden":"true"})));
}
function reviewCard(r:CustomerReview) {
  return node("article",{class:"redcarpert-review-card","data-review-id":r.id},[
    stars(r.rating),
    node("blockquote",{},[node("p",{},[r.review])]),
    node("div",{class:"redcarpert-review-attribution"},[
      node("h3",{},[r.customerName]),
      node("time",{datetime:r.date},[new Intl.DateTimeFormat("en-ZA",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(r.date))]),
      ...(r.dressName?[node("p",{},[r.dressName])]:[]),
    ]),
  ]);
}
function field(label:string,id:string,control:DocumentElement,helper:DocumentNode[] = []) {
  return node("div",{class:"redcarpert-review-field"},[node("label",{for:id},[label]),control,...helper]);
}
function reviewDialog() {
  return node("dialog",{class:"redcarpert-review-dialog","data-review-dialog":"","aria-labelledby":"review-dialog-title","aria-describedby":"review-dialog-help"},[
    node("div",{class:"redcarpert-review-dialog-inner"},[
      node("header",{class:"redcarpert-review-dialog-header"},[
        node("button",{type:"button",class:"redcarpert-review-close","data-review-close":"","aria-label":"Close review form"},[node("i",{class:"fa-solid fa-xmark","aria-hidden":"true"})]),
        node("h2",{id:"review-dialog-title",tabindex:"-1"},["Leave a Review"]),
        node("p",{id:"review-dialog-help"},["Share your experience with Redcarpert. Reviews are sent privately for approval."]),
      ]),
      node("form",{"data-review-form":"",method:"dialog"},[
        node("div",{class:"redcarpert-review-form-body"},[
          field("Your name *","review-name",node("input",{id:"review-name",name:"customerName",type:"text",required:"",maxlength:"100",autocomplete:"name",placeholder:"Enter your name"})),
          node("fieldset",{class:"redcarpert-review-rating"},[
            node("legend",{},["Your rating *"]),
            node("div",{class:"redcarpert-review-rating-options"},Array.from({length:5},(_,i)=>node("label",{class:"redcarpert-review-rating-option"},[
              node("input",{type:"radio",name:"rating",value:String(i+1),required:"","aria-label":String(i+1)+" out of 5 stars"}),
              node("i",{class:"fa-regular fa-star","aria-hidden":"true"}),
            ]))),
            node("p",{"data-review-rating-label":"","aria-live":"polite"},["Select your rating"]),
          ]),
          field("Your experience *","review-text",node("textarea",{id:"review-text",name:"review",required:"",maxlength:"2000",rows:"4",placeholder:"Tell us about your experience","aria-describedby":"review-character-count"}),[
            node("p",{id:"review-character-count",class:"redcarpert-review-counter","data-review-counter":"","aria-live":"off"},["0 / 2000"]),
          ]),
          node("div",{class:"redcarpert-review-permission"},[
            node("label",{class:"redcarpert-review-consent"},[
              node("input",{type:"checkbox",name:"permissionToPublish",value:"yes",required:"","aria-describedby":"review-consent-help"}),
              node("span",{},["Allow Redcarpert to publish my review and display name. *"]),
            ]),
            node("p",{id:"review-consent-help",class:"redcarpert-review-privacy"},["Required to submit your review."]),
          ]),
        ]),
        node("div",{class:"redcarpert-review-form-footer"},[
          node("button",{type:"submit",class:"redcarpert-review-send"},[node("i",{class:"fa-brands fa-whatsapp","aria-hidden":"true"}),"Send via WhatsApp"]),
          node("p",{class:"redcarpert-review-privacy"},["Opens a draft in WhatsApp. You choose when to send it."]),
        ]),
      ]),
    ]),
  ]);
}
export function renderCustomerReviews(reviews:readonly CustomerReview[]=customerReviews, demonstration=false):DocumentNode[] {
  if (!demonstration && reviews.some(r=>r.id.startsWith("demo-"))) throw new Error("Demonstration reviews require explicit preview mode");
  const {count,average}=reviewSummary(reviews);
  return [
    node("section",{class:"redcarpert-editorial-hero redcarpert-reviews-intro","aria-labelledby":"reviews-heading"},[
      node("h2",{id:"reviews-heading"},["Kind Words From ",node("span",{class:"redcarpert-heading-emphasis"},["Our Brides"])]),
      ...(demonstration?[node("p",{class:"redcarpert-review-demo-notice","data-review-demo":""},["Design preview — fictional reviews, not genuine customer feedback."])]:[]),
      node("p",{class:"redcarpert-editorial-lead"},["Real experiences. Beautiful memories."]),
      ...(average===null?[node("p",{},["Customer reviews will appear here once they are approved for publication."])]:[
        node("div",{class:"redcarpert-review-summary"},[
          stars(average),
          node("p",{class:"redcarpert-review-average"},[average.toFixed(1)+" out of 5"]),
          node("p",{},["Based on "+count+(demonstration?" demonstration ":" published ")+(count===1?"review":"reviews")]),
        ]),
      ]),
    ]),
    ...(count?[node("section",{class:"redcarpert-review-list","aria-label":demonstration?"Demonstration customer reviews":"Published customer reviews"},[
      node("div",{class:"redcarpert-review-grid","data-review-grid":""},reviews.map(reviewCard)),
      node("p",{class:"redcarpert-review-count","data-review-count":"",role:"status"},["Showing "+count+" of "+count+" reviews"]),
      node("button",{type:"button",class:"redcarpert-review-more","data-review-more":"",hidden:""},["Load More"]),
    ])]:[]),
    node("section",{class:"redcarpert-editorial-panel redcarpert-review-share","aria-labelledby":"review-share-title"},[
      node("h2",{id:"review-share-title"},["Share Your Experience"]),
      node("p",{},["Were we part of your special day? We would love to hear your story."]),
      node("button",{type:"button",class:"redcarpert-review-send","data-review-open":"","aria-haspopup":"dialog",hidden:""},[node("i",{class:"fa-brands fa-whatsapp","aria-hidden":"true"}),"Leave a Review"]),
      node("p",{"data-review-fallback":""},[node("a",{href:"/contact-us/"},["Contact our team to share your feedback."])]),
    ]),
    reviewDialog(),
  ];
}
