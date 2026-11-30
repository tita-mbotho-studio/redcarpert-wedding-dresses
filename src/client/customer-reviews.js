import { buildWhatsAppUrl } from '../config/whatsapp.ts';

const PAGE_SIZE=9;
const RATING_LABELS=['Select your rating','Very dissatisfied','Dissatisfied','Average','Satisfied','Excellent'];

export function initializeCustomerReviews() {
  const dialog=document.querySelector('[data-review-dialog]');
  const opener=document.querySelector('[data-review-open]');
  const form=dialog?.querySelector('[data-review-form]');
  if(!dialog||!opener||!form||typeof dialog.showModal!=='function')return;
  const name=form.elements.namedItem('customerName');
  const review=form.elements.namedItem('review');
  const rating=form.elements.namedItem('rating');
  const consent=form.elements.namedItem('permissionToPublish');
  const sync=()=>{
    const selected=Number(rating.value)||0;
    form.querySelectorAll('.redcarpert-review-rating-option').forEach((label,i)=>{
      label.classList.toggle('is-selected',i<selected);
      const icon=label.querySelector('i');
      icon.classList.toggle('fa-solid',i<selected);
      icon.classList.toggle('fa-regular',i>=selected);
    });
    form.querySelector('[data-review-rating-label]').textContent=RATING_LABELS[selected];
    form.querySelector('[data-review-counter]').textContent=review.value.length+' / 2000';
  };
  opener.hidden=false;
  document.querySelector('[data-review-fallback]').hidden=true;
  opener.addEventListener('click',()=>{dialog.showModal();dialog.querySelector('#review-dialog-title').focus({preventScroll:true});});
  dialog.querySelector('[data-review-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>opener.focus());
  form.addEventListener('input',event=>{
    if(event.target===name||event.target===review)event.target.setCustomValidity('');
    sync();
  });
  form.addEventListener('change',sync);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    name.setCustomValidity(name.value.trim()?'':'Please enter your name.');
    review.setCustomValidity(review.value.trim()?'':'Please enter your review.');
    if(!form.reportValidity())return;
    const stars=Number(rating.value);
    if(!Number.isInteger(stars)||stars<1||stars>5)return;
    const message=[
      'Hello Redcarpert Wedding Dresses,','','I would like to share my experience.','',
      '*Name:* '+name.value.trim(),'*Rating:* '+stars+'/5','','*Review:*',review.value.trim(),'',
      '*Permission to publish:* '+(consent.checked?'Yes':'No'),'','Thank you.',
    ].join('\n');
    // Same-tab handoff avoids popup blocking. No storage or public write endpoint.
    window.location.assign(buildWhatsAppUrl(message));
  });
  sync();
  const grid=document.querySelector('[data-review-grid]');
  const more=document.querySelector('[data-review-more]');
  const count=document.querySelector('[data-review-count]');
  if(!grid||!more||!count)return;
  const cards=[...grid.children];
  let shown=Math.min(PAGE_SIZE,cards.length);
  const render=()=>{
    cards.forEach((card,i)=>{card.hidden=i>=shown;});
    more.hidden=shown>=cards.length;
    count.textContent='Showing '+shown+' of '+cards.length+' reviews';
  };
  more.addEventListener('click',()=>{
    const first=cards[shown];
    shown=Math.min(shown+PAGE_SIZE,cards.length);render();
    if(first){first.tabIndex=-1;first.focus();}
  });
  render();
}
