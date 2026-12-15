/**
 * Free-Tier FCM HTTP v1 Push Sender (Google Apps Script)
 * Deploy as a Web App ("Execute as: Me", "Who has access: Anyone") on script.google.com
 * and set its URL in VITE_FREE_PUSH_WEBHOOK_URL (or settings.pushWebhookUrl).
 *
 * Script Properties required:
 *   FCM_PROJECT_ID   = musf-wafy-union
 *   FCM_CLIENT_EMAIL = <service-account-email>
 *   FCM_PRIVATE_KEY  = <service-account-private-key>
 */

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents || '{}');
    var tokens = Array.isArray(payload.tokens) ? payload.tokens : [];
    var title = String(payload.title || 'MUSF Union Notice');
    var body = String(payload.body || '');
    var data = payload.data || {};

    if (!tokens.length) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'No tokens' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var props = PropertiesService.getScriptProperties();
    var projectId = props.getProperty('FCM_PROJECT_ID') || 'musf-wafy-union';
    var accessToken = getFcmAccessToken_(props);
    var endpoint = 'https://fcm.googleapis.com/v1/projects/' + projectId + '/messages:send';

    var sent = 0;
    for (var i = 0; i < tokens.length; i++) {
      var res = UrlFetchApp.fetch(endpoint, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + accessToken },
        muteHttpExceptions: true,
        payload: JSON.stringify({
          message: {
            token: tokens[i],
            notification: { title: title, body: body },
            data: data
          }
        })
      });
      if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
        sent++;
      }
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true, sent: sent }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getFcmAccessToken_(props) {
  var email = props.getProperty('FCM_CLIENT_EMAIL');
  var key = (props.getProperty('FCM_PRIVATE_KEY') || '').replace(/\\n/g, '\n');
  var now = Math.floor(Date.now() / 1000);
  var header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  var claim = Utilities.base64EncodeWebSafe(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));
  var sigBytes = Utilities.computeRsaSha256Signature(header + '.' + claim, key);
  var jwt = header + '.' + claim + '.' + Utilities.base64EncodeWebSafe(sigBytes);
  var tokenRes = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: {
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    }
  });
  return JSON.parse(tokenRes.getContentText()).access_token;
}
