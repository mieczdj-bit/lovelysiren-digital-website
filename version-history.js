// Public component accepts only published release data from a trusted public adapter.
export function renderVersionHistory(root, entries = []) {
  root.replaceChildren();
  const details = document.createElement('details'), heading = document.createElement('summary');
  heading.textContent = 'Version History'; details.append(heading); details.open = true;
  const list = document.createElement('div'); list.className = 'version-history-list'; list.tabIndex = 0;
  list.setAttribute('aria-label', 'Release history');
  const releases = entries.filter(e => e.status === 'published').sort((a,b) => b.date.localeCompare(a.date));
  if (!releases.length) { const p=document.createElement('p');p.textContent='No public releases yet.';list.append(p); }
  releases.forEach((entry,index) => {
    const item=document.createElement('details'), label=document.createElement('summary');
    item.open=index===0;label.textContent=`Version ${entry.version} · ${entry.date} · ${entry.platform}`;
    item.append(label);
    for(const line of [entry.title,entry.summary,...(entry.features||[]),...(entry.improvements||[]),...(entry.fixes||[]),...(entry.notes||[])]) {
      const p=document.createElement('p');p.textContent=line;item.append(p);
    }
    list.append(item);
  });
  details.append(list);root.append(details);
}
const root = typeof document !== 'undefined' && document.querySelector('[data-version-history]');
if(root) renderVersionHistory(root);
