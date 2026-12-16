const fs=require('fs'),{createHash}=require('crypto'),{OAuth2Client}=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'))('google-auth-library');
// Read a locally protected token file produced by a trusted OAuth consent flow.
// No cloud writes. Never commit the token file or the nonce.
(async()=>{
 const {GOOGLE_TEST_TOKEN_FILE:file,GOOGLE_TEST_OAUTH_CLIENT_ID:audience,GOOGLE_TEST_NONCE:nonce}=process.env;
 if(!file||!audience||!nonce||nonce.length<32)throw Error('Protected token file, OAuth audience and session nonce required');
 const token=fs.readFileSync(file,'utf8').trim();
 const ticket=await new OAuth2Client().verifyIdToken({idToken:token,audience});
 const p=ticket.getPayload(),now=Math.floor(Date.now()/1000);
 if(!p||!['accounts.google.com','https://accounts.google.com'].includes(p.iss)||p.aud!==audience||p.nonce!==nonce||p.email_verified!==true||!/^\d{5,128}$/.test(p.sub||'')||!Number.isSafeInteger(p.iat)||p.iat>now||now-p.iat>300||p.exp<=now)throw Error('Invalid identity proof');
 const key=createHash('sha256').update('google.com:'+p.sub).digest('hex');
 console.log(JSON.stringify({document:'basicIdentityTestSubjects/'+key,fields:{enabled:true,expiresAt:Date.now()+300000},note:'Review and authorize operator provisioning separately.'},null,2));
})().catch(()=>{console.error('Identity proof verification failed.');process.exitCode=1;});
