const vm=require('node:vm');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const tables={KhachHang:[['ID','Ten','DienThoai','DuAn','Nguon','TrangThai','NhuCau','NganSach','NgayTao','LanTuongTacCuoi','NgayChamTiep','HanhDongTiep','GhiChu']],TuongTac:[['ID']],WebsiteIntake:[['RequestID','KhachID','ThoiGian','TrangThaiEmail','NoiDung']]};
let mailCount=0,mailFails=false;
function sheet(name){return {getDataRange:()=>({getValues:()=>tables[name]}),getLastRow:()=>tables[name].length,appendRow:r=>tables[name].push(r),getRange:(row,col)=>({setNumberFormat(){return this;},setValues(rows){for(let i=0;i<rows.length;i++){tables[name][row-1+i]??=[];rows[i].forEach((v,j)=>tables[name][row-1+i][col-1+j]=v);}return this;},setValue(v){tables[name][row-1][col-1]=v;}})};}
const context=vm.createContext({console,PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'test-secret'})},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},SpreadsheetApp:{openById:()=>({getSheetByName:sheet,getUrl:()=> 'https://example.test/crm'}),flush(){}},Utilities:{getUuid:()=>require('node:crypto').randomUUID(),formatDate:()=> '2026-12-02'},MailApp:{getRemainingDailyQuota:()=>100,sendEmail(){if(mailFails)throw Error('mail');mailCount++;}}});
vm.runInContext(fs.readFileSync(__dirname+'/WebsiteIntake.gs','utf8'),context);
function send(lead,secret='test-secret'){return context.doPost({postData:{contents:JSON.stringify({secret,lead})}});}
const lead={requestId:require('node:crypto').randomUUID(),name:'Khách kiểm thử',phone:'+84909876543',product:'Nhà phố liền kề',area:'100–125 m²',note:'=FORMULA'};
assert.equal(send(lead,'wrong').ok,false);assert.equal(tables.KhachHang.length,1);
assert.equal(send(lead).ok,true);assert.equal(tables.KhachHang.length,2);assert.equal(mailCount,1);
assert.equal(tables.KhachHang[1][12],"'=FORMULA");
send(lead);assert.equal(tables.KhachHang.length,2);assert.equal(tables.TuongTac.length,2);assert.equal(mailCount,1);
tables.KhachHang[1][5]='Đang chăm';tables.KhachHang[1][10]='2026-12-20';
send({...lead,requestId:require('node:crypto').randomUUID()});assert.equal(tables.KhachHang.length,2);assert.equal(tables.KhachHang[1][5],'Đang chăm');assert.equal(tables.KhachHang[1][10],'2026-12-20');
mailFails=true;assert.equal(send({...lead,phone:'+84901234567',requestId:require('node:crypto').randomUUID()}).ok,true);assert.equal(tables.WebsiteIntake.at(-1)[3],'failed');
console.log('PASS unauthorized request, creation, formula escaping, idempotency, existing customer preservation, email failure retention');
