/**
 * Free-Tier FCM HTTP v1 Push Sender (Google Apps Script)
 * Deploy as a Web App ("Execute as: Me", "Who has access: Anyone") on script.google.com
 * and set its URL in VITE_FREE_PUSH_WEBHOOK_URL.
 *
 * Script Properties required:
 *   FCM_PROJECT_ID   = musf-wafy-union
 *   FCM_CLIENT_EMAIL = <service-account-email>
 *   FCM_PRIVATE_KEY  = <service-account-private-key>
 */

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, service: 'MUSF FCM Push Webhook' })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    if (payload.action === 'backup') {
      return handleBackup_(payload);
    }

    var title = String(payload.title || 'MUSF Union Notice');
    var body = String(payload.body || '');
    var audience = String(payload.audience || 'all').toLowerCase();
    var targetUrl = String(payload.url || 'https://musf-wafy-union.web.app/');
    var rawData = payload.data || {};
    var data = {};
    for (var k in rawData) {
      if (Object.prototype.hasOwnProperty.call(rawData, k) && rawData[k] != null) {
        data[k] = String(rawData[k]);
      }
    }
    var notifId = rawData && rawData.notifId ? String(rawData.notifId) : String(Date.now());
    var notifTag = 'musf-notif-' + notifId;
    data.title = title;
    data.body = body;
    data.url = targetUrl;
    data.notifId = notifId;
    data.tag = notifTag;

    var props = PropertiesService.getScriptProperties();
    var projectId = props.getProperty('FCM_PROJECT_ID') || 'musf-wafy-union';
    var accessToken = getFcmAccessToken_(props);

    var tokens = Array.isArray(payload.tokens) ? payload.tokens.filter(Boolean) : [];
    if (!tokens.length) {
      tokens = fetchFirestoreTokens_(projectId, accessToken, audience);
    }

    if (!tokens.length) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, sent: 0, reason: 'No subscribed device tokens found' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var endpoint = 'https://fcm.googleapis.com/v1/projects/' + projectId + '/messages:send';
    var sent = 0;
    var failed = 0;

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
            webpush: {
              headers: {
                Urgency: 'high',
                TTL: '86400'
              },
              notification: {
                title: title,
                body: body,
                icon: 'https://musf-wafy-union.web.app/musf-official-emblem.png',
                badge: 'https://musf-wafy-union.web.app/musf-official-emblem.png',
                tag: notifTag,
                renotify: false
              },
              fcm_options: {
                link: targetUrl
              }
            },
            data: data
          }
        })
      });
      var code = res.getResponseCode();
      if (code >= 200 && code < 300) {
        sent++;
      } else {
        failed++;
      }
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, sent: sent, failed: failed, targeted: tokens.length })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function fetchFirestoreTokens_(projectId, accessToken, audience) {
  var unique = {};
  var out = [];
  var pageToken = '';

  do {
    var url =
      'https://firestore.googleapis.com/v1/projects/' +
      projectId +
      '/databases/(default)/documents/users?pageSize=300' +
      (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');

    var res = UrlFetchApp.fetch(url, {
      method: 'get',
      headers: { Authorization: 'Bearer ' + accessToken },
      muteHttpExceptions: true
    });
    if (res.getResponseCode() < 200 || res.getResponseCode() >= 300) break;

    var json = JSON.parse(res.getContentText() || '{}');
    var docs = Array.isArray(json.documents) ? json.documents : [];

    for (var i = 0; i < docs.length; i++) {
      var fields = docs[i].fields || {};
      var role = fields.role && fields.role.stringValue ? String(fields.role.stringValue).toLowerCase() : '';
      if (!matchesAudience_(role, audience)) continue;

      var single = fields.fcmToken && fields.fcmToken.stringValue ? String(fields.fcmToken.stringValue) : '';
      if (single && !unique[single]) {
        unique[single] = true;
        out.push(single);
      }

      var arrVals =
        fields.fcmTokens &&
        fields.fcmTokens.arrayValue &&
        Array.isArray(fields.fcmTokens.arrayValue.values)
          ? fields.fcmTokens.arrayValue.values
          : [];

      for (var j = 0; j < arrVals.length; j++) {
        var tok = arrVals[j] && arrVals[j].stringValue ? String(arrVals[j].stringValue) : '';
        if (tok && !unique[tok]) {
          unique[tok] = true;
          out.push(tok);
        }
      }
    }

    pageToken = json.nextPageToken || '';
  } while (pageToken);

  return out;
}

function matchesAudience_(role, audience) {
  if (!audience || audience === 'all') return true;
  if (audience === 'students') return !role || role === 'student';
  if (audience === 'leaders') return role === 'leader';
  if (audience === 'judges') return role === 'judge';
  if (audience === 'conveners') return role === 'convener';
  if (audience === 'executives') return role === 'executive' || role === 'admin' || role === 'director';
  return true;
}

function getFcmAccessToken_(props) {
  var email = props.getProperty('FCM_CLIENT_EMAIL');
  var key = (props.getProperty('FCM_PRIVATE_KEY') || '').replace(/\\n/g, '\n');
  var now = Math.floor(Date.now() / 1000);
  var header = Utilities.base64EncodeWebSafe(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  var claim = Utilities.base64EncodeWebSafe(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore',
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

function handleBackup_(payload) {
  try {
    var folderName = 'MUSF_App_Backups';
    var folders = DriveApp.getFoldersByName(folderName);
    var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

    var fileName = String(payload.fileName || ('musf-backup-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json'));
    var content = typeof payload.backupData === 'string'
      ? payload.backupData
      : JSON.stringify(payload.backupData || {}, null, 2);

    var file = folder.createFile(fileName, content, 'application/json');
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        fileName: file.getName(),
        fileId: file.getId(),
        fileUrl: file.getUrl(),
        folderUrl: folder.getUrl()
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
