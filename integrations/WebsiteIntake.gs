/** Separate intake app: writes to existing CRM; never serves customer data. */
const INTAKE_SHEET_ID = 'SET_PRIVATE_CRM_SHEET_ID'; // Set privately in Apps Script, not in the public repository.
const INTAKE_EMAIL = 'SET_PRIVATE_NOTIFICATION_EMAIL';
const INTAKE_HEADERS = ['RequestID','KhachID','ThoiGian','TrangThaiEmail','NoiDung'];
function setupWebsiteIntake() {
  const ss = SpreadsheetApp.openById(INTAKE_SHEET_ID);
  const expected = ['ID','Ten','DienThoai','DuAn','Nguon','TrangThai','NhuCau','NganSach','NgayTao','LanTuongTacCuoi','NgayChamTiep','HanhDongTiep','GhiChu'];
  if (JSON.stringify(ss.getSheetByName('KhachHang').getRange(1,1,1,13).getValues()[0]) !== JSON.stringify(expected)) throw Error('CRM headers differ; no changes made');
  let log = ss.getSheetByName('WebsiteIntake');
  if (!log) { log=ss.insertSheet('WebsiteIntake'); log.appendRow(INTAKE_HEADERS); log.setFrozenRows(1); }
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('WEBSITE_INTAKE_SECRET')) props.setProperty('WEBSITE_INTAKE_SECRET', Utilities.getUuid()+Utilities.getUuid());
  MailApp.getRemainingDailyQuota(); // Request email permission during setup, without sending mail.
  console.log('Intake ready. No customer records changed.');
}
function doGet() { return json_({ok:false,error:'POST only'}); }
function json_(v) { return ContentService.createTextOutput(JSON.stringify(v)).setMimeType(ContentService.MimeType.JSON); }
function text_(v,n) { return String(v==null?'':v).trim().slice(0,n); }
function safe_(v) { return /^[=+@-]/.test(String(v)) ? "'"+v : v; }
function normalizePhone_(v) { return String(v).replace(/[\s().-]/g,'').replace(/^\+84/,'0'); }
function doPost(e) {
  try {
    if (!e || !e.postData || e.postData.contents.length>12000) throw Error('Invalid request');
    const data=JSON.parse(e.postData.contents), secret=PropertiesService.getScriptProperties().getProperty('WEBSITE_INTAKE_SECRET');
    if (!secret || data.secret!==secret) return json_({ok:false,error:'Unauthorized'});
    const v=data.lead||{}, name=text_(v.name,100), phone=normalizePhone_(v.phone), product=text_(v.product,80), area=text_(v.area,80), note=text_(v.note,450), requestId=text_(v.requestId,80);
    if ((name.match(/\p{L}/gu)||[]).length<2 || !/^\+?\d{9,15}$/.test(phone) || !/^[a-zA-Z0-9-]{20,80}$/.test(requestId) || !product || !area) throw Error('Invalid lead');
    const lock=LockService.getScriptLock(); lock.waitLock(20000);
    let result;
    try {
      const ss=SpreadsheetApp.openById(INTAKE_SHEET_ID), log=ss.getSheetByName('WebsiteIntake'), customers=ss.getSheetByName('KhachHang');
      if (!log) throw Error('Setup required');
      const logs=log.getDataRange().getValues(), prior=logs.find((r,i)=>i&&r[0]===requestId);
      if (prior) return json_({ok:true,requestId,notification:prior[3]});
      const rows=customers.getDataRange().getValues(), existing=rows.find((r,i)=>i&&normalizePhone_(r[2])===phone);
      const now=new Date(), day=Utilities.formatDate(now,'Asia/Ho_Chi_Minh','yyyy-MM-dd'), time=Utilities.formatDate(now,'Asia/Ho_Chi_Minh','yyyy-MM-dd HH:mm:ss');
      const content='Yêu cầu từ website: '+product+'; diện tích: '+area+(note?'; '+note:'');
      const id=existing?String(existing[0]):'KH-'+Utilities.getUuid().slice(0,12);
      // Existing customers retain name, source, status and follow-up dates.
      if (!existing) customers.getRange(customers.getLastRow()+1,1,1,13).setNumberFormat('@').setValues([[id,name,phone,'Vinhomes Green Paradise','Website','Mới',product+' · '+area,'',day,'','','Liên hệ tư vấn',note].map(safe_)]);
      ss.getSheetByName('TuongTac').appendRow(['TT-'+Utilities.getUuid().slice(0,12),id,day,'Website',content,'Yêu cầu báo giá mới','','Liên hệ tư vấn'].map(safe_));
      const row=log.getLastRow()+1;
      log.getRange(row,1,1,5).setNumberFormat('@').setValues([[requestId,id,time,'pending',content].map(safe_)]);
      SpreadsheetApp.flush();
      result={ok:true,requestId,notification:'pending'};
      try {
        if (MailApp.getRemainingDailyQuota()<1) throw Error('Email quota');
        MailApp.sendEmail({to:INTAKE_EMAIL,subject:'[Website] Yêu cầu tư vấn · '+name,body:['Khách gửi yêu cầu trên Hiếu Thắng Realty.', 'Họ tên: '+name,'Điện thoại: '+phone,'Dự án: Vinhomes Green Paradise','Loại nhà: '+product,'Diện tích: '+area,'Ghi chú: '+note,'Khách: '+id,'Thời gian: '+time,'Đã lưu trong CRM.',ss.getUrl()].join('\n')});
        log.getRange(row,4).setValue('sent'); result.notification='sent';
      } catch (_) { log.getRange(row,4).setValue('failed'); result.notification='failed'; }
    } finally { lock.releaseLock(); }
    return json_(result);
  } catch (_) { return json_({ok:false,error:'Cannot save lead'}); }
}
