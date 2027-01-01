(()=>{
 const host='https://account.lovelysirendigital.com/account/';
 const menu=document.querySelector('.header-controls .account');
 if(!menu)return;
 const summary=menu.querySelector('summary'),list=menu.querySelector('.account-list');
 if(!summary||!list)return;
 summary.textContent='Google Sign-in';summary.setAttribute('aria-label','Google sign-in');
 list.replaceChildren();
 const link=document.createElement('a');link.href=host;link.textContent='Continue with Google';list.append(link);
})();
