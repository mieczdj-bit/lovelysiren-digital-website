export function renderAvatarGallery({root,grid,status,avatars,selected,save}){
 grid.replaceChildren();
 for(const a of avatars){
  if(!/^((portrait|badge)-[1-9][0-9]*)\.webp$/.test(a.image||''))continue;
  const button=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
  button.type='button';button.className='avatar-choice';button.setAttribute('aria-pressed',String(a.id===selected));
  img.src='../assets/avatars/'+a.image;img.alt='';img.width=80;img.height=80;label.textContent=a.label;
  button.append(img,label);grid.append(button);
  button.addEventListener('click',async()=>{
   if(a.id===selected)return;
   const choices=[...grid.querySelectorAll('button')];choices.forEach(b=>b.disabled=true);status.textContent='Saving avatar…';
   try{await save(a.id);selected=a.id;for(const b of choices)b.setAttribute('aria-pressed',String(b===button));status.textContent='Avatar saved.';}
   catch{status.textContent='Could not save your avatar. Please try again.';}
   finally{choices.forEach(b=>b.disabled=false);button.focus();}
  });
 }
 root.hidden=!grid.children.length;
}
