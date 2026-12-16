const esbuild=require('esbuild');
esbuild.buildSync({entryPoints:['admin-local/firebase-entry.js'],outfile:'admin-local/vendor/firebase-auth.js',bundle:true,format:'esm',minify:true,target:'es2022',legalComments:'eof'});
