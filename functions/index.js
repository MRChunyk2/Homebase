/**
 * Billing kill switch.
 *
 * Cloud Billing budgets only SEND ALERTS — they do not stop spending. This
 * function is what turns the $50 budget into an actual hard stop: the budget
 * publishes to the `billing-killswitch` Pub/Sub topic, this function reads the
 * message, and if spend has passed the budget it detaches the billing account
 * from the project.
 *
 * What that does, concretely:
 *   - Hosting keeps serving, Google sign-in keeps working.
 *   - Firestore keeps working within the free (Spark) daily quotas, so the
 *     roster and dashboards keep loading.
 *   - Cloud Storage stops: file uploads fail and stored files stop loading.
 *
 * In other words the site degrades, it does not go down. Re-enable by
 * relinking the billing account in the Firebase console (~30 seconds).
 * Do not leave billing disabled long-term — stored files can be at risk.
 *
 * GOTCHA — it re-trips within the same month. The budget is MONTHLY, so once
 * this has fired the month's spend is already over the limit. Re-linking
 * billing means the next budget notification (several arrive per day) sees you
 * still over budget and disables billing again. After re-linking, either raise
 * the kill-switch budget above the month's actual spend until the 1st, or
 * leave Storage off until the budget resets. The same warning is in the
 * "Homebase — BILLING KILL SWITCH FIRED" Cloud Monitoring alert, which emails
 * will@ and michael@ with full recovery steps when this fires.
 */
const { onMessagePublished } = require('firebase-functions/v2/pubsub');
const logger = require('firebase-functions/logger');

const PROJECT_ID = 'advance-intranet';
const BILLING_INFO = `https://cloudbilling.googleapis.com/v1/projects/${PROJECT_ID}/billingInfo`;

// Token for the function's own service account, from the metadata server.
async function accessToken() {
  const r = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    { headers: { 'Metadata-Flavor': 'Google' } }
  );
  if (!r.ok) throw new Error('metadata token failed: ' + r.status);
  return (await r.json()).access_token;
}

exports.billingKillSwitch = onMessagePublished(
  {
    topic: 'billing-killswitch',
    region: 'us-central1',
    retry: false,
    // Dedicated identity holding Billing Account Administrator. Kept off the
    // default compute service account so no other function inherits the power
    // to switch billing off.
    serviceAccount: 'billing-killswitch@advance-intranet.iam.gserviceaccount.com',
  },
  async (event) => {
    const data = event.data?.message?.json || {};
    const cost = Number(data.costAmount);
    const budget = Number(data.budgetAmount);
    const name = data.budgetDisplayName || '(unnamed budget)';

    logger.info('budget notification', {
      budget: name, cost, budgetAmount: budget,
      threshold: data.alertThresholdExceeded, currency: data.currencyCode,
    });

    if (!Number.isFinite(cost) || !Number.isFinite(budget)) {
      logger.warn('missing cost/budget amounts — ignoring', { data });
      return;
    }

    // Only fire when spend has actually passed the budget. Lower-threshold
    // notifications (50%, 90%) fall through here and do nothing.
    if (cost <= budget) {
      logger.info(`under budget ($${cost} of $${budget}) — no action`);
      return;
    }

    const token = await accessToken();
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };

    // Read current state — but never treat an UNREADABLE response as "already
    // disabled". Only a positive confirmation that billing is off is grounds
    // for skipping; anything else falls through and still attempts the
    // disable, because the entire point is to stop the spend.
    const curRes = await fetch(BILLING_INFO, { headers });
    if (curRes.ok) {
      const cur = await curRes.json().catch(() => ({}));
      if (cur.billingEnabled === false) {
        logger.info('billing already disabled — nothing to do');
        return;
      }
    } else {
      logger.warn(`could not read billing state (HTTP ${curRes.status}) — ` +
        'attempting the disable anyway');
    }

    logger.error(`SPEND EXCEEDED: $${cost} of $${budget} on "${name}" — DISABLING BILLING`);
    const res = await fetch(BILLING_INFO, {
      method: 'PUT', headers, body: JSON.stringify({ billingAccountName: '' }),
    });
    const body = await res.json().catch(() => ({}));

    if (res.ok && body.billingEnabled === false) {
      logger.error('BILLING DISABLED for ' + PROJECT_ID + '. Storage is now offline; ' +
        'Hosting and Firestore (free quotas) keep running. Relink billing in the ' +
        'Firebase console to restore — but note the budget is MONTHLY, so after ' +
        'relinking you must raise the budget above this month\'s spend or this ' +
        'will fire again within hours.');
    } else {
      logger.error('FAILED to disable billing — check that this function\'s service ' +
        'account has the Billing Account Administrator role.',
        { status: res.status, body });
    }
  }
);


/**
 * Job applications (public apply.html, Nov 2026).
 *
 * When a candidate submits, send them a confirmation email. Email goes out through the
 * Firebase "Trigger Email from Firestore" extension (firebase/firestore-send-email): this
 * function adds a document to the `mail` collection and the extension delivers it over SMTP.
 * Clients can't read or write `mail` (no rule matches it), so the form can't be used to send
 * arbitrary email. If the extension isn't installed yet, the `mail` doc simply waits.
 *
 * Setup (once, by whoever deploys): install the extension with
 *   Mail collection: mail · Default FROM: "Advance Psychotherapy Practice <hr@advancepsychotherapy.org>"
 *   SMTP: Google Workspace SMTP relay or an app password for the HR mailbox
 * then: cd functions && npm install && firebase deploy --only functions --project advance-intranet
 */
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();

function escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

exports.applicationReceived = onDocumentCreated(
  { document: 'applications/{appId}', region: 'us-central1' },
  async (event) => {
    const d = event.data && event.data.data();
    if (!d) return;
    const to = String(d['Email Address'] || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to) || to.length > 150) {
      logger.warn('application without a usable email', { appId: event.params.appId });
      return;
    }
    const first = String(d['Preferred Name'] || d['_name'] || '').trim().split(/\s+/)[0] || 'there';
    const position = String(d['Position'] || 'a clinical position');
    const text =
      `Hi ${first},\n\n` +
      `Thank you for applying for ${position} at Advance Psychotherapy Practice. We've received your application` +
      `${d._resume ? ' and resume' : ''}.\n\n` +
      `A member of our leadership team reads every application personally. If your background is a good fit, ` +
      `we'll reach out by email to talk about next steps.\n\n` +
      `Warmly,\nThe Advance Psychotherapy Practice team\nhr@advancepsychotherapy.org`;
    const html =
      `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2937;max-width:560px">` +
      `<div style="background:#122B67;color:#fff;padding:18px 22px;border-radius:10px 10px 0 0;font-size:18px;font-weight:bold">Application received</div>` +
      `<div style="border:1px solid #e5e7eb;border-top:0;padding:20px 22px;border-radius:0 0 10px 10px">` +
      `<p>Hi ${escHtml(first)},</p>` +
      `<p>Thank you for applying for <b>${escHtml(position)}</b> at Advance Psychotherapy Practice. We've received your application${d._resume ? ' and resume' : ''}.</p>` +
      `<p>A member of our leadership team reads every application personally. If your background is a good fit, we'll reach out by email to talk about next steps.</p>` +
      `<p style="margin-top:22px">Warmly,<br>The Advance Psychotherapy Practice team<br><a href="mailto:hr@advancepsychotherapy.org" style="color:#18A9B6">hr@advancepsychotherapy.org</a></p>` +
      `</div></div>`;
    await admin.firestore().collection('mail').add({
      to,
      replyTo: 'hr@advancepsychotherapy.org',
      message: { subject: 'We received your application — Advance Psychotherapy Practice', text, html },
      appId: event.params.appId,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    logger.info('confirmation queued', { appId: event.params.appId });
  }
);

/**
 * Storage permissions (Dec 15 2026, c195).
 *
 * Firebase Storage rules in this project can't read Firestore (firestore.get/exists fail), so
 * storage.rules used to name the only accounts allowed to upload. That meant a Super Admin who
 * wasn't one of those named accounts (e.g. a new HR Super Admin) couldn't upload to Employee Files,
 * Private Docs, policies or the library.
 *
 * Fix: each person's Homebase role + permission levels are copied onto their sign-in token as
 * custom claims, which Storage rules CAN read:
 *   hbRole  — userRoles/{email}.role ('superadmin', 'admin', …)
 *   hbSid   — userRoles/{email}.staffId
 *   hbOn    — permConfig/live.on (new Roles & permissions in force)
 *   hbLv    — { area: 1|2 } for the file areas below, only where that level covers everyone
 * The app calls syncMyClaims right after sign-in (and again if an upload is refused) and refreshes
 * its token when anything changed. The function only ever reads the caller's OWN records with admin
 * rights, so nobody can grant themselves anything — permissions are still set in Roles & permissions.
 * Deploy: firebase deploy --only functions --project advance-intranet
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const HB_FILE_AREAS = ['npd', 'ceu', 'bulk', 'hbm', 'paper', 'pd'];
const HB_NO_SCOPE = ['bulk', 'hbm', 'paper'];   // areas without a "whose data" scope
exports.syncMyClaims = onCall({ region: 'us-central1' }, async (req) => {
  const a = req.auth;
  const email = String((a && a.token && a.token.email) || '').toLowerCase();
  if (!a || !email || a.token.email_verified !== true) throw new HttpsError('unauthenticated', 'Sign in first');
  if (!/@advancepsychotherapy\.org$/.test(email)) throw new HttpsError('permission-denied', 'Practice accounts only');
  const db = admin.firestore();
  const [r, p, c] = await Promise.all([
    db.doc('userRoles/' + email).get(), db.doc('userPerms/' + email).get(), db.doc('permConfig/live').get()]);
  const rd = r.exists ? r.data() : {}, pd = p.exists ? p.data() : {};
  const on = c.exists && c.data().on === true;
  const lv = {};
  if (on) {
    const L = pd.lv || {}, vsc = pd.vsc || {}, msc = pd.msc || {};
    HB_FILE_AREAS.forEach((k) => {
      const n = Number(L[k] || 0); if (!n) return;
      const sc = n >= 2 ? msc[k] : vsc[k];
      if (HB_NO_SCOPE.includes(k) || sc === 'all') lv[k] = n;
    });
  }
  const want = { hbRole: String(rd.role || ''), hbSid: String(rd.staffId || ''), hbOn: on, hbLv: lv };
  const user = await admin.auth().getUser(a.uid);
  const cur = user.customClaims || {};
  const same = ['hbRole', 'hbSid', 'hbOn', 'hbLv'].every((k) => JSON.stringify(cur[k]) === JSON.stringify(want[k]));
  if (!same) await admin.auth().setCustomUserClaims(a.uid, Object.assign({}, cur, want));
  logger.info('syncMyClaims', { email, role: want.hbRole, changed: !same });
  return { changed: !same, role: want.hbRole };
});
