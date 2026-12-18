// Only Firebase's documented web SDK fields may enter browser bundles.
export function publicFirebaseOptions(config) {
 return Object.fromEntries(['projectId','authDomain','apiKey','appId','storageBucket','messagingSenderId','measurementId']
  .filter(key=>typeof config?.[key]==='string').map(key=>[key,config[key]]));
}
