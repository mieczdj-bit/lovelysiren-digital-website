const RTA_PROJECT_ID = 'road-trip-arcade';
const LOCAL_PROJECT_ID = 'demo-road-trip-arcade';
const DATABASE_SUFFIXES = ['.firebaseio.com', '.firebasedatabase.app'];
const projectPattern = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

function requiredProjectId(env) {
  const projectId = env.LOVELYSIREN_FIREBASE_PROJECT_ID;
  if (typeof projectId !== 'string' || !projectPattern.test(projectId) || projectId === RTA_PROJECT_ID) {
    throw new Error('An explicit, separate LovelySiren Firebase project ID is required');
  }
  for (const runtimeProject of [env.GCLOUD_PROJECT, env.GOOGLE_CLOUD_PROJECT]) {
    if (runtimeProject && runtimeProject !== projectId) throw new Error('Runtime project does not match the LovelySiren project');
  }
  return projectId;
}

function databaseUrlFor(projectId, env) {
  const value = env.ACCOUNT_DATABASE_URL;
  let url;
  try { url = new URL(value); } catch { throw new Error('An explicit company database URL is required'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      /road-trip-arcade/i.test(url.hostname) || !DATABASE_SUFFIXES.some(suffix => url.hostname.endsWith(suffix))) {
    throw new Error('Database URL must be an HTTPS Realtime Database in the company project');
  }
  const instanceId = env.ACCOUNT_DATABASE_INSTANCE_ID;
  if (typeof instanceId !== 'string' || !/^[a-z][a-z0-9-]{3,62}[a-z0-9]$/.test(instanceId) || /road-trip-arcade/i.test(instanceId)) {
    throw new Error('An explicit company database instance ID is required');
  }
  if (!url.hostname.startsWith(`${instanceId}.`)) throw new Error('Database URL does not match the configured company instance');
  return { databaseURL: url.origin, databaseInstanceId: instanceId };
}

function serviceAccount(env, key, projectId) {
  const email = env[key];
  if (typeof email !== 'string' || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]@[a-z][a-z0-9-]{4,28}[a-z0-9]\.iam\.gserviceaccount\.com$/.test(email) ||
      !email.endsWith(`@${projectId}.iam.gserviceaccount.com`) || /road-trip-arcade/i.test(email)) {
    throw new Error(`${key} must be a dedicated service account in the LovelySiren project`);
  }
  return email;
}

export function resolveDeploymentConfig(env = process.env) {
  const local = env.FUNCTIONS_EMULATOR === 'true';
  if (local) {
    if ((env.GCLOUD_PROJECT && env.GCLOUD_PROJECT !== LOCAL_PROJECT_ID) || (env.GOOGLE_CLOUD_PROJECT && env.GOOGLE_CLOUD_PROJECT !== LOCAL_PROJECT_ID) ||
        (env.LOVELYSIREN_FIREBASE_PROJECT_ID && env.LOVELYSIREN_FIREBASE_PROJECT_ID !== LOCAL_PROJECT_ID)) {
      throw new Error('Local tests must use the isolated demo project');
    }
    const projectId = LOCAL_PROJECT_ID;
    return { local, projectId, databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`, databaseInstanceId: `${projectId}-default-rtdb`, apiServiceAccount: undefined, guardServiceAccount: undefined };
  }
  if (env.FIREBASE_AUTH_EMULATOR_HOST || env.FIREBASE_DATABASE_EMULATOR_HOST) throw new Error('Emulator hosts are forbidden in the live runtime');
  const projectId = requiredProjectId(env);
  return {
    local,
    projectId,
    ...databaseUrlFor(projectId, env),
    apiServiceAccount: serviceAccount(env, 'ACCOUNT_API_SERVICE_ACCOUNT', projectId),
    guardServiceAccount: serviceAccount(env, 'ACCOUNT_AUTH_GUARD_SERVICE_ACCOUNT', projectId)
  };
}
