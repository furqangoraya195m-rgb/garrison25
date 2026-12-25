/* Manual Google Apps Script sync. No Cloudflare, API key or API secret. */
(function () {
  'use strict';
  // Paste the deployed Google Apps Script Web App /exec URL here.
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbyKewZKHrSQhY7o6twJHsKzZl-z7sx3Zgj3hGLIqCfHwyTUKepI3WoLt3YkZO3PYpuz/exec';
  const BATCH_SIZE = 300;
  let sessionToken = '';
  let currentUser = null;

  function postAction(payload) {
    return new Promise((resolve, reject) => {
      const token = 'sms_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      const frame = document.createElement('iframe'), form = document.createElement('form');
      frame.name = 'smsAuthFrame_' + token; frame.style.display = 'none';
      form.method = 'POST'; form.action = ENDPOINT; form.target = frame.name; form.style.display = 'none';
      const data = document.createElement('input'); data.type='hidden'; data.name='data'; data.value=JSON.stringify(payload);
      const tokenField = document.createElement('input'); tokenField.type='hidden'; tokenField.name='token'; tokenField.value=token;
      form.append(data, tokenField); document.body.append(frame, form);
      let finished=false; const timer=setTimeout(()=>finish(new Error('Authentication request timed out.')),30000);
      function cleanup(){window.removeEventListener('message',onMessage);clearTimeout(timer);form.remove();frame.remove();}
      function finish(err,result){if(finished)return;finished=true;cleanup();if(err)reject(err);else resolve(result);}
      function onMessage(event){if(!event.data||event.data.type!=='school-sms-sync'||event.data.token!==token)return;const r=event.data.result;if(!r||!r.ok)finish(new Error(r&&r.error||'Request failed.'));else finish(null,r);}
      window.addEventListener('message',onMessage); try{form.submit();}catch(e){finish(e);}
    });
  }

  async function login(username, pin) {
    endpointReady();
    const result = await postAction({action:'login', username, pin});
    sessionToken = result.token;
    currentUser = result;
    applyPermissions();
    return {username:result.username, role:result.role, permissions:result.permissions, expiresIn:result.expiresIn};
  }
  function logout(){sessionToken='';currentUser=null;}
  function can(store, operation){ if(!currentUser)return false; if(String(currentUser.role||'').toLowerCase()==='admin')return true; return !!(currentUser.permissions && currentUser.permissions[store] && currentUser.permissions[store][operation]); }
  function applyPermissions(){ document.querySelectorAll('[data-upload-store]').forEach(b=>{b.hidden=!can(b.dataset.uploadStore,'upload');}); document.querySelectorAll('[data-download-store]').forEach(b=>{b.hidden=!can(b.dataset.downloadStore,'download');}); }


  function endpointReady() {
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(ENDPOINT)) {
      throw new Error('sync/sync-manager.js mein Apps Script Web App URL set karein.');
    }
  }

  function jsonp(params) {
    return new Promise((resolve, reject) => {
      const callback = 'smsSyncCallback_' + Date.now() + '_' + Math.floor(Math.random() * 1000000);
      const script = document.createElement('script');
      const url = new URL(ENDPOINT);
      Object.entries({...params, token:sessionToken, callback}).forEach(([k, v]) => url.searchParams.set(k, String(v)));
      let timer;
      window[callback] = data => { cleanup(); resolve(data); };
      function cleanup() { clearTimeout(timer); delete window[callback]; script.remove(); }
      script.onerror = () => { cleanup(); reject(new Error('Google Apps Script se connection nahi ho saka. URL/deployment check karein.')); };
      timer = setTimeout(() => { cleanup(); reject(new Error('Download timeout. Internet aur Apps Script deployment check karein.')); }, 45000);
      script.src = url.toString();
      document.head.appendChild(script);
    });
  }

  function postBatch(store, records) {
    return new Promise((resolve, reject) => {
      const token = 'sms_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      const frame = document.createElement('iframe');
      const form = document.createElement('form');
      const data = JSON.stringify({action:'push', store, records, token:sessionToken});
      frame.name = 'smsSyncFrame_' + token;
      frame.style.display = 'none';
      form.method = 'POST'; form.action = ENDPOINT; form.target = frame.name; form.style.display = 'none';
      const dataField = document.createElement('input');
      dataField.type = 'hidden'; dataField.name = 'data'; dataField.value = data;
      const tokenField = document.createElement('input');
      tokenField.type = 'hidden'; tokenField.name = 'token'; tokenField.value = token;
      form.append(dataField, tokenField);
      document.body.append(frame, form);
      let finished = false;
      const timer = setTimeout(() => finish(new Error('Upload response timeout. Apps Script deployment/permission check karein.')), 60000);
      function cleanup() {
        window.removeEventListener('message', onMessage);
        clearTimeout(timer); form.remove(); frame.remove();
      }
      function finish(err, result) {
        if (finished) return;
        finished = true; cleanup();
        if (err) reject(err); else resolve(result);
      }
      function onMessage(event) {
        if (!event.data ||
            event.data.type !== 'school-sms-sync' || event.data.token !== token) return;
        const result = event.data.result;
        if (!result || !result.ok) finish(new Error((result && result.error) || 'Upload failed.'));
        else finish(null, result);
      }
      window.addEventListener('message', onMessage);
      try { form.submit(); } catch (err) { finish(err); }
    });
  }

  async function uploadStore(store) {
    if(!can(store,'upload')) throw new Error('Aap ko is sheet ka Upload permission nahi hai.');
    endpointReady();
    await SchoolDB.ready();
    if (!SchoolDB.stores.includes(store)) throw new Error('Unknown data list: ' + store);
    const local = await SchoolDB.all(store);
    const summary = {store, inserted:0, updated:0, ignored:0, submitted:0};
    for (let i = 0; i < local.length; i += BATCH_SIZE) {
      const original = local.slice(i, i + BATCH_SIZE);
      const batch = original.map(record => ({
        id: String(record.id),
        createdAt: record.createdAt || new Date().toISOString(),
        updatedAt: record.updatedAt || record.createdAt || new Date().toISOString(),
        deleted: false, payload: record
      }));
      if (!batch.length) continue;
      const result = await postBatch(store, batch);
      summary.inserted += Number(result.inserted || 0);
      summary.updated += Number(result.updated || 0);
      summary.ignored += Number(result.ignored || 0);
      summary.submitted += batch.length;
      await SchoolDB.bulkPut(store, original.map(r => ({...r, _syncStatus:'synced'})));
    }
    return summary;
  }

  async function uploadAll() {
    endpointReady();
    await SchoolDB.ready();
    const summary = {inserted:0, updated:0, ignored:0, submitted:0};
    for (const store of SchoolDB.stores) {
      const local = await SchoolDB.all(store);
      for (let i = 0; i < local.length; i += BATCH_SIZE) {
        const original = local.slice(i, i + BATCH_SIZE);
        const batch = original.map(record => ({
          id: String(record.id),
          createdAt: record.createdAt || new Date().toISOString(),
          updatedAt: record.updatedAt || record.createdAt || new Date().toISOString(),
          deleted: false, payload: record
        }));
        if (!batch.length) continue;
        const result = await postBatch(store, batch);
        summary.inserted += Number(result.inserted || 0);
        summary.updated += Number(result.updated || 0);
        summary.ignored += Number(result.ignored || 0);
        summary.submitted += batch.length;
        const synced = original.map(r => ({...r, _syncStatus:'synced'}));
        await SchoolDB.bulkPut(store, synced);
      }
    }
    return summary;
  }

  async function downloadStore(store) {
    if(!can(store,'download')) throw new Error('Aap ko is sheet ka Download permission nahi hai.');
    endpointReady();
    await SchoolDB.ready();
    if (!SchoolDB.stores.includes(store)) throw new Error('Unknown data list: ' + store);
    let received = 0, updatedLocal = 0, retainedLocal = 0, offset = 0;
    do {
      const result = await jsonp({action:'pull', store, limit:BATCH_SIZE, offset});
      if (!result || !result.ok) throw new Error((result && result.error) || 'Download failed for ' + store);
      const records = result.records || [];
      for (const rec of records) {
        const id = String(rec.id), local = await SchoolDB.get(store, id);
        if (rec.deleted) {
          if (local && Date.parse(rec.updatedAt || 0) >= Date.parse(local.updatedAt || 0)) { await SchoolDB.remove(store, id); updatedLocal++; }
          continue;
        }
        if (!rec.payload || typeof rec.payload !== 'object') continue;
        const remote = {...rec.payload, id, createdAt:rec.createdAt || rec.payload.createdAt, updatedAt:rec.updatedAt || rec.payload.updatedAt, _syncStatus:'synced'};
        if (!local || Date.parse(remote.updatedAt || 0) >= Date.parse(local.updatedAt || 0)) { await SchoolDB.bulkPut(store, [remote]); updatedLocal++; }
        else retainedLocal++;
        received++;
      }
      offset = Number(result.nextOffset || (offset + records.length));
      if (!result.hasMore || records.length === 0) break;
    } while (true);
    return {store, received, updatedLocal, retainedLocal};
  }

  async function downloadAll() {
    endpointReady();
    await SchoolDB.ready();
    let received = 0, updatedLocal = 0, retainedLocal = 0;
    for (const store of SchoolDB.stores) {
      let offset = 0;
      do {
        const result = await jsonp({action:'pull', store, limit:BATCH_SIZE, offset});
        if (!result || !result.ok) throw new Error((result && result.error) || 'Download failed for ' + store);
        const records = result.records || [];
        for (const rec of records) {
          const id = String(rec.id);
          const local = await SchoolDB.get(store, id);
          if (rec.deleted) {
            if (local && Date.parse(rec.updatedAt || 0) >= Date.parse(local.updatedAt || 0)) {
              await SchoolDB.remove(store, id);
              updatedLocal++;
            }
            continue;
          }
          if (!rec.payload || typeof rec.payload !== 'object') continue;
          const remote = {...rec.payload, id, createdAt:rec.createdAt || rec.payload.createdAt,
            updatedAt:rec.updatedAt || rec.payload.updatedAt, _syncStatus:'synced'};
          if (!local || Date.parse(remote.updatedAt || 0) >= Date.parse(local.updatedAt || 0)) {
            await SchoolDB.bulkPut(store, [remote]);
            updatedLocal++;
          } else {
            retainedLocal++;
          }
          received++;
        }
        offset = Number(result.nextOffset || (offset + records.length));
        if (!result.hasMore || records.length === 0) break;
      } while (true);
    }
    return {received, updatedLocal, retainedLocal};
  }

  window.SchoolCloudSync = { login, logout, can, applyPermissions, uploadAll, uploadStore, downloadAll, downloadStore }; 
})();
