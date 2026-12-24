const field=(name,label,type='text',extra='',id=name)=>`<div class="account-field"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="${type}" required ${extra}></div>`;
const consent='<div class="account-acceptance"><input id="accepted" name="accepted" type="checkbox" required><label for="accepted">I am 18 or older and accept the <a href="https://lovelysirendigital.com/terms.html">Terms</a> and <a href="https://lovelysirendigital.com/privacy.html">Privacy Policy</a>.</label></div>';
const personal=(prefix='')=>field('firstName','First name','text','autocomplete="given-name" maxlength="80"',prefix+'firstName')+
 field('lastName','Last name','text','autocomplete="family-name" maxlength="80"',prefix+'lastName')+field('birthDate','Date of birth','date','autocomplete="bday"',prefix+'birthDate');
const message='<p id="form-message" class="account-message" role="status" aria-live="polite"></p>';
export const pages={
 'create.html':`<h1>Create an LSD Account</h1><p>Create your LovelySiren Digital account with an email address and password. Registration is for adults 18 and older and requires email verification and acceptance of the current policies.</p>
 <form id="password-register">${field('email','Email address','email','autocomplete="email" maxlength="254"')}
 ${field('password','Password','password','autocomplete="new-password" minlength="15" maxlength="128"')}
 ${field('confirmPassword','Confirm password','password','autocomplete="new-password" minlength="15" maxlength="128"')}
 ${personal()}${consent}<button class="account-primary">Create LSD Account</button></form>
 <p>Already have an LSD account? <a href="sign-in.html">Sign in</a></p>${message}`,
 'sign-in.html':`<h1>Sign in to your LSD Account</h1><form id="password-login">${field('email','Email address','email','autocomplete="username"')}
 ${field('password','Password','password','autocomplete="current-password"')}<button class="account-primary">Sign In</button></form>
 <p><a href="forgot-password.html">Forgot password?</a> · <a href="create.html">Create an LSD Account</a></p>
 <div class="account-or">OR</div><button id="google" class="google-button" type="button">Continue with Google</button>${message}`,
 'verify-email.html':`<h1>Verify Your Email</h1><p>Open the verification link sent to your email, then return here.</p>
 <form id="verification-details" hidden>${personal()}${consent}<button class="account-primary">Complete account setup</button></form>
 <button id="check" class="account-primary">Check verification</button> <button id="resend">Resend email</button>${message}`,
 'index.html':`<h1>Account Management</h1><p id="identity"></p><section id="profile" hidden><h2>Your Profile</h2>
 <p id="display-name"></p><a href="settings.html">Account Settings</a></section>
 <p><a href="sign-in.html">Sign In</a> · <a href="create.html">Create Account</a></p>
 <button id="logout">Sign Out</button>${message}`,
 'settings.html':`<h1>Account Settings</h1><form id="display">${field('displayName','Display name','text','maxlength="40"')}<button class="account-primary">Save</button></form>
 <fieldset id="avatar" class="avatar-gallery" hidden><legend>Choose your avatar</legend><p>Choose a picture to save it as your avatar.</p>
 <div id="avatar-options" class="avatar-gallery-grid"></div><p id="avatar-status" role="status" aria-live="polite"></p></fieldset>
 <form id="upgrade" hidden><h2>Full membership</h2><label><input name="accepted" type="checkbox" required aria-describedby="membership-policy-links"> Accept the current membership policies</label>
 <p id="membership-policy-links"><a href="https://lovelysirendigital.com/terms.html" target="_blank" rel="noopener noreferrer">Review Terms</a> · <a href="https://lovelysirendigital.com/privacy.html" target="_blank" rel="noopener noreferrer">Review Privacy Policy</a> (opens in a new tab)</p>
 ${field('upgradeEmail','Account email','email','autocomplete="username"')}${field('upgradePassword','Password','password','autocomplete="current-password" minlength="15"')}
 <button class="account-primary">Upgrade</button></form>
 <section id="delete-section" hidden><h2>Delete your company account</h2>
 <p>This permanently removes your LovelySiren account and associated eligible company data. Game data and purchases may have separate retention requirements.</p>
 <p><a href="https://lovelysirendigital.com/delete-account.html">Read account deletion information</a></p>
 <form id="delete-form"><div id="delete-password-field" hidden>${field('deletePassword','Confirm current password','password','autocomplete="current-password" disabled')}</div>
 <label><input type="checkbox" id="delete-confirm" required> I understand this action is permanent.</label>
 <button class="account-primary">Confirm account deletion</button></form></section>
 <section id="delete-recovery" hidden><h2>Finish account deletion</h2><p>Keep this tab open until deletion is complete.</p>
 <button id="delete-retry" type="button" class="account-primary">Continue deletion</button></section>
 <button id="logout">Sign Out</button>${message}`,
 'forgot-password.html':`<h1>Reset Password</h1><form id="reset">${field('email','Email address','email','autocomplete="email"')}<button class="account-primary">Send reset email</button></form>${message}`
};
