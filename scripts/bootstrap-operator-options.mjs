// Local operator listeners only. The optional origin must already be authorized.
export function bootstrapOperatorOptions(args,defaultPort,{allowRenew=false}={}){
 const allowed=new Set(['--apply','--localhost-5000',...(allowRenew?['--renew']:[])]);
 const files=args.filter(a=>!a.startsWith('--')),flags=args.filter(a=>a.startsWith('--'));
 if(files.length!==1||!files[0]||flags.some(f=>!allowed.has(f))||new Set(flags).size!==flags.length||
   flags.includes('--renew')&&!flags.includes('--apply'))throw Error('Invalid bootstrap arguments');
 const port=flags.includes('--localhost-5000')?5000:defaultPort;
 if(![5000,8765,8766].includes(port))throw Error('Unsupported bootstrap port');
 return {file:files[0],apply:flags.includes('--apply'),renew:flags.includes('--renew'),port,
  origin:'http://localhost:'+port,host:'localhost:'+port};
}
