export async function saveSettingsDisplayName({client,form,status}) {
 const field = form.elements.namedItem('displayName');
 const button = form.querySelector('button[type="submit"],button:not([type])');
 if (!field || !button || button.disabled) return;
 button.disabled = true;
 status.textContent = 'Saving display name…';
 try {
  await client.restore();
  const saved = await client.updateProfile(field.value);
  if (typeof saved?.displayName !== 'string') throw Error('invalid-profile-response');
  field.value = saved.displayName;
  status.textContent = 'Display name saved.';
 } catch (error) {
  const messages = {
   'invalid-display-name':'Enter a display name between 2 and 40 characters using letters, numbers or supported punctuation.',
   'display-name-unavailable':'That display name is unavailable. Choose another name.',
   'consent-required':'Review the updated account policies before saving.',
   'sign-in-required':'Sign in again before saving your display name.',
  };
  status.textContent = Object.hasOwn(messages,error?.code) ? messages[error.code] :
   'Could not save your display name. Check your connection and try again.';
 } finally {
  button.disabled = false;
 }
}
