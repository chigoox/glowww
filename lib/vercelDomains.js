// Takes a custom domain off the hosting project.
export async function detachDomain(domain) {
  const { VERCEL_PROJECT_ID, VERCEL_TOKEN, VERCEL_TEAM_ID } = process.env;
  if (!VERCEL_PROJECT_ID || !VERCEL_TOKEN) return;
  const team = VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(VERCEL_TEAM_ID)}` : '';
  await fetch(`https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/domains/${encodeURIComponent(domain)}${team}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${VERCEL_TOKEN}` }
  });
}
