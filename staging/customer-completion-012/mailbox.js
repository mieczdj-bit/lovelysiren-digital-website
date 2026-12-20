import {request} from './auth.js';
import {el} from './shared.js';

export async function renderMailbox(host,signal){
 const list=el('div');host.append(el('h2','Mailbox'),list);
 const load=async()=>{
  list.replaceChildren();
  try{
   let after;const seen=new Set();let count=0;
   do{
    const page=await request('customer.mailbox.v1',after?{after}:{},signal);
    if(signal.aborted)return;
    for(const message of page.messages||[]){
     if(message.removed)continue;
     count++;const card=el('article');card.className='lsd-card';
     card.append(el('h3',message.subject),el('p',message.readAt?'Read':'Unread'),el('p',message.body));
     if(message.attachments?.length)card.append(el('p',message.claimed?'Rewards claimed':'Rewards available'));
     const status=el('p');status.setAttribute('role','status');
     const action=(label,kind)=>{
      const b=el('button',label);b.type='button';b.className='lsd-action';
      b.onclick=async()=>{
       if(kind==='delete'&&!confirm('Remove this message from your mailbox?'))return;
       for(const button of card.querySelectorAll('button'))button.disabled=true;
       try{
        const result=await request('customer.mail-action.v1',{id:message.id,kind},signal);
        if(result.protected){status.textContent='Claim the attached reward before removing this message.';return;}
        if(!signal.aborted)await load();
       }catch{if(!signal.aborted)status.textContent='Unable to update this message. Please try again.';}
       finally{for(const button of card.querySelectorAll('button'))button.disabled=false;}
      };card.append(b);
     };
     if(!message.readAt)action('Mark as read','read');
     if(message.attachments?.length&&!message.claimed)action('Claim reward','claim');
     action('Remove message','delete');card.append(status);list.append(card);
    }
    after=page.hasMore?page.cursor:null;
    if(after){const key=JSON.stringify(after);if(seen.has(key)||seen.size>=100)throw Error('Invalid cursor');seen.add(key);}
   }while(after&&!signal.aborted);
   if(!count)list.append(el('p','Your mailbox is empty.'));
  }catch{if(!signal.aborted){list.replaceChildren(el('p','Mailbox is temporarily unavailable.'));const b=el('button','Try again');b.className='lsd-action';b.onclick=()=>void load();list.append(b);}}
 };
 await load();
}
