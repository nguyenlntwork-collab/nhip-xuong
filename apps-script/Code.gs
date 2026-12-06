/**
 * Nhịp Xưởng – máy chủ dữ liệu (Google Apps Script) có đăng nhập riêng cho từng nhân viên.
 *
 * CÀI ĐẶT
 * 1. Tạo Google Sheet, mở Tiện ích mở rộng > Apps Script, dán toàn bộ file này.
 *    (Hoặc tạo script riêng và dán ID của Sheet vào SHEET_ID.)
 * 2. Đổi SETUP_KEY thành một mã bí mật chỉ bạn biết. Mã này CHỈ dùng một lần
 *    để tạo tài khoản quản lý đầu tiên trong app (Dữ liệu và cài đặt > Tạo tài khoản quản lý).
 * 3. Triển khai > Tùy chọn triển khai mới > Ứng dụng web
 *    (Thực thi với tư cách: Tôi; Người có quyền truy cập: Bất kỳ ai) > Triển khai.
 *    Link chỉ là địa chỉ máy chủ: không đăng nhập đúng mã nhân viên và mật khẩu thì không ghi hay đọc được gì.
 * 4. Mỗi lần sửa file: Triển khai > Quản lý triển khai > Chỉnh sửa > Phiên bản mới (giữ nguyên link).
 *
 * Trang tính: NhanVien (tài khoản), May (danh sách máy), DungMay, SanLuong, Checklist,
 * TheBatThuong, GoiBaoTri, XuLyThe, NhatKyDangNhap. Mật khẩu chỉ lưu dạng băm, không lưu chữ thường.
 */
var SETUP_KEY = 'doi-ma-nay';
var SHEET_ID = '';
var PHOTO_FOLDER = 'Nhịp Xưởng - Ảnh';
var DATA_SHEETS = ['DungMay', 'SanLuong', 'Checklist', 'TheBatThuong', 'GoiBaoTri', 'XuLyThe'];
var WORKER_SHEETS = ['DungMay', 'SanLuong', 'Checklist', 'TheBatThuong', 'GoiBaoTri', 'KiemTra'];
var EMP_HEAD = ['Mã NV', 'Họ tên', 'Tổ', 'Ca', 'Chức danh', 'Vai trò', 'Trạng thái', 'Muối', 'Mật khẩu (băm)', 'Phải đổi mật khẩu', 'Cập nhật', 'Hồ sơ'];
var MAY_HEAD = ['Mã máy', 'Tên máy', 'Khu', 'Tốc độ lý tưởng (kg/phút)'];
var SESSION_DAYS = 30;

function ss_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet(); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function now_() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'); }
function hash_(salt, pass) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pass, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function sheet_(name, head) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function emps_() {
  var sh = sheet_('NhanVien', EMP_HEAD);
  if (sh.getLastColumn() < EMP_HEAD.length) sh.getRange(1, 1, 1, EMP_HEAD.length).setValues([EMP_HEAD]).setFontWeight('bold');
  var v = sh.getDataRange().getValues(), h = v.shift();
  return v.map(function (r, i) { var o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = r[j]; }); return o; }).filter(function (o) { return o['Mã NV']; });
}
function pub_(e) { return { ma: String(e['Mã NV']), ten: e['Họ tên'], to: e['Tổ'], ca: e['Ca'], chucDanh: e['Chức danh'], vaiTro: e['Vai trò'] === 'quan_ly' ? 'quan_ly' : 'cong_nhan', trangThai: e['Trạng thái'] || 'Đang làm', hoSo: hoSo_(e) }; }
function hoSo_(e) { try { return e['Hồ sơ'] ? JSON.parse(e['Hồ sơ']) : {}; } catch (x) { return {}; } }
function machines_() {
  var sh = sheet_('May', MAY_HEAD);
  if (sh.getLastRow() < 2) {
    var d = [['TR1', 'Máy trộn 1', 'tron', 14], ['TR2', 'Máy trộn 2', 'tron', 14], ['KS1', 'Kéo sợi 1', 'keo', 6], ['KS2', 'Kéo sợi 2', 'keo', 6], ['KS3', 'Kéo sợi 3', 'keo', 6],
      ['D01', 'Dệt tròn 01', 'det', 10], ['D02', 'Dệt tròn 02', 'det', 10], ['D03', 'Dệt tròn 03', 'det', 10], ['D04', 'Dệt tròn 04', 'det', 10],
      ['TM1', 'Máy tráng màng', 'trang', 70], ['IN1', 'Máy in', 'trang', 65], ['CM1', 'Máy cắt may 1', 'may', 30], ['CM2', 'Máy cắt may 2', 'may', 30]];
    sh.getRange(2, 1, d.length, 4).setValues(d);
  }
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().filter(function (r) { return r[0]; }).map(function (r) { return [String(r[0]), String(r[1]), String(r[2]), Number(r[3]) || 0]; });
}
function audit_(ma, what) { sheet_('NhatKyDangNhap', ['Thời điểm', 'Mã NV', 'Sự kiện']).appendRow([now_(), ma, what]); }

/* phiên đăng nhập lưu trong Script Properties */
function newToken_(ma) {
  var t = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  PropertiesService.getScriptProperties().setProperty('s_' + t, JSON.stringify({ ma: ma, exp: Date.now() + SESSION_DAYS * 86400000 }));
  return t;
}
function who_(token) {
  if (!token) return null;
  var p = PropertiesService.getScriptProperties(), raw = p.getProperty('s_' + token);
  if (!raw) return null;
  var s = JSON.parse(raw);
  if (s.exp < Date.now()) { p.deleteProperty('s_' + token); return null; }
  var e = emps_().filter(function (x) { return String(x['Mã NV']) === s.ma; })[0];
  if (!e || e['Trạng thái'] === 'Nghỉ việc') return null;
  return e;
}
function dropSessions_(ma) {
  var p = PropertiesService.getScriptProperties(), all = p.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('s_') === 0) { try { var s = JSON.parse(all[k]); if (s.ma === ma || s.exp < Date.now()) p.deleteProperty(k); } catch (e) { p.deleteProperty(k); } } });
}
function tooMany_(ma) {
  var c = CacheService.getScriptCache(), n = Number(c.get('f_' + ma) || 0);
  return n >= 5;
}
function fail_(ma) { var c = CacheService.getScriptCache(), n = Number(c.get('f_' + ma) || 0) + 1; c.put('f_' + ma, String(n), 900); }

function folder_() { var it = DriveApp.getFoldersByName(PHOTO_FOLDER); return it.hasNext() ? it.next() : DriveApp.createFolder(PHOTO_FOLDER); }
function savePhoto_(dataUrl, name) {
  var m = String(dataUrl).match(/^data:(image\/[a-z]+);base64,(.+)$/);
  if (!m) return '';
  var f = folder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name + '.jpg'));
  return f.getUrl(); // chỉ chủ Drive và người được chia sẻ mới mở được
}

function writeRows_(name, rows) {
  var sh = sheet_(name, ['Mã bản ghi']);
  var lastCol = sh.getLastColumn(), headers = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].filter(String) : [];
  rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (headers.indexOf(k) < 0) headers.push(k); }); });
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  var idCol = headers.indexOf('Mã bản ghi') + 1, seen = {};
  if (idCol && sh.getLastRow() > 1) sh.getRange(2, idCol, sh.getLastRow() - 1, 1).getValues().forEach(function (v) { seen[v[0]] = true; });
  var vals = rows.filter(function (r) { return !seen[r['Mã bản ghi']]; }).map(function (r) {
    if (r['Ảnh'] && String(r['Ảnh']).indexOf('data:image') === 0) r['Ảnh'] = savePhoto_(r['Ảnh'], name + '-' + r['Mã bản ghi']);
    return headers.map(function (h) { var v = r[h]; return v === undefined || v === null ? '' : v; });
  });
  if (!vals.length) return;
  var range = sh.getRange(sh.getLastRow() + 1, 1, vals.length, headers.length);
  range.setNumberFormat('@'); range.setValues(vals);
  ['Thời gian dừng (phút)', 'Sản lượng (kg)', 'Phế phẩm khởi động (kg)', 'Phế phẩm (kg)', 'Thời gian ca (phút)', 'Bảo trì có kế hoạch (phút)', 'Tốc độ lý tưởng (kg/phút)'].forEach(function (h) {
    var c = headers.indexOf(h) + 1;
    if (c) { var rg = sh.getRange(range.getRow(), c, vals.length, 1); rg.setNumberFormat('0.0#'); rg.setValues(rg.getValues().map(function (x) { var n = Number(String(x[0]).replace(',', '.')); return [isNaN(n) || x[0] === '' ? x[0] : n]; })); }
  });
}

function readData_(days) {
  var since = days > 0 ? Utilities.formatDate(new Date(Date.now() - days * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd') : '';
  var ss = ss_(), out = { ok: true };
  DATA_SHEETS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) { out[name] = []; return; }
    var v = sh.getDataRange().getValues(), h = v.shift();
    out[name] = v.map(function (row) { var o = {}; h.forEach(function (k, i) { var x = row[i]; o[k] = x instanceof Date ? Utilities.formatDate(x, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss') : x; }); return o; })
      .filter(function (o) { return !since || name === 'XuLyThe' || name === 'TheBatThuong' || String(o['Ngày'] || o['Thời điểm'] || '').slice(0, 10) >= since; });
  });
  return out;
}

function handle_(d) {
  var a = d.action;
  if (a === 'ping') return { ok: true, hasManager: emps_().some(function (e) { return e['Vai trò'] === 'quan_ly'; }) };

  if (a === 'bootstrap') {
    if (!SETUP_KEY || SETUP_KEY === 'doi-ma-nay') return { ok: false, error: 'Chủ Sheet chưa đặt SETUP_KEY trong Apps Script' };
    if (d.key !== SETUP_KEY) return { ok: false, error: 'Sai mã cài đặt' };
    if (emps_().some(function (e) { return e['Vai trò'] === 'quan_ly'; })) return { ok: false, error: 'Đã có tài khoản quản lý. Hãy đăng nhập.' };
    if (!d.ma || !d.ten || !d.pass || String(d.pass).length < 6) return { ok: false, error: 'Cần mã, họ tên và mật khẩu từ 6 ký tự' };
    var salt = Utilities.getUuid();
    sheet_('NhanVien', EMP_HEAD).appendRow([String(d.ma), d.ten, d.to || 'Ban quản lý', d.ca || '', d.chucDanh || 'Quản lý sản xuất', 'quan_ly', 'Đang làm', salt, hash_(salt, d.pass), '', now_()]);
    machines_(); audit_(d.ma, 'Tạo tài khoản quản lý đầu tiên');
    return { ok: true };
  }

  if (a === 'login') {
    var ma = String(d.ma || '').trim();
    if (tooMany_(ma)) return { ok: false, error: 'Sai mật khẩu quá 5 lần. Thử lại sau 15 phút.' };
    var e = emps_().filter(function (x) { return String(x['Mã NV']).toLowerCase() === ma.toLowerCase(); })[0];
    if (!e || e['Trạng thái'] === 'Nghỉ việc' || hash_(e['Muối'], String(d.pass || '')) !== e['Mật khẩu (băm)']) { fail_(ma); audit_(ma, 'Đăng nhập sai'); return { ok: false, error: 'Sai mã nhân viên hoặc mật khẩu' }; }
    audit_(e['Mã NV'], 'Đăng nhập');
    return { ok: true, token: newToken_(String(e['Mã NV'])), user: pub_(e), mustChange: e['Phải đổi mật khẩu'] === 'Có', machines: machines_() };
  }

  var me = who_(d.token);
  if (!me) return { ok: false, auth: false, error: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' };
  var mgr = me['Vai trò'] === 'quan_ly';

  if (a === 'me') return { ok: true, user: pub_(me), mustChange: me['Phải đổi mật khẩu'] === 'Có', machines: machines_() };
  if (a === 'logout') { PropertiesService.getScriptProperties().deleteProperty('s_' + d.token); return { ok: true }; }

  if (a === 'changePass') {
    if (hash_(me['Muối'], String(d.old || '')) !== me['Mật khẩu (băm)']) return { ok: false, error: 'Mật khẩu hiện tại không đúng' };
    if (String(d.pass || '').length < 6) return { ok: false, error: 'Mật khẩu mới cần ít nhất 6 ký tự' };
    var salt2 = Utilities.getUuid(), sh = sheet_('NhanVien', EMP_HEAD);
    sh.getRange(me._row, 8, 1, 4).setValues([[salt2, hash_(salt2, d.pass), '', now_()]]);
    audit_(me['Mã NV'], 'Đổi mật khẩu');
    return { ok: true };
  }

  if (a === 'log') {
    (d.batches || []).forEach(function (b) {
      if (!b || !b.sheet || !b.rows || !b.rows.length) return;
      var name = String(b.sheet);
      if (WORKER_SHEETS.indexOf(name) < 0 && !(mgr && name === 'XuLyThe')) return;
      // người ghi luôn lấy theo tài khoản đăng nhập, không theo dữ liệu máy gửi lên
      b.rows.forEach(function (r) { r['Nhân viên'] = me['Họ tên']; r['Mã NV'] = String(me['Mã NV']); });
      writeRows_(name, b.rows);
    });
    return { ok: true };
  }

  if (!mgr) return { ok: false, error: 'Chỉ quản lý mới dùng được chức năng này' };

  if (a === 'data') return readData_(Number(d.days || 0));
  if (a === 'users') return { ok: true, users: emps_().map(pub_), machines: machines_() };
  if (a === 'saveUser') {
    var u = d.user || {}, list = emps_(), cur = list.filter(function (x) { return String(x['Mã NV']) === String(u.ma); })[0], shN = sheet_('NhanVien', EMP_HEAD);
    if (!u.ma || !u.ten) return { ok: false, error: 'Cần mã và họ tên' };
    var role = u.vaiTro === 'quan_ly' ? 'quan_ly' : 'cong_nhan';
    if (cur) {
      shN.getRange(cur._row, 2, 1, 6).setValues([[u.ten, u.to || '', u.ca || '', u.chucDanh || '', role, u.trangThai || 'Đang làm']]);
      if (u.trangThai === 'Nghỉ việc') dropSessions_(String(u.ma));
      if (d.hoSo) shN.getRange(cur._row, EMP_HEAD.length).setValue(JSON.stringify(d.hoSo));
    } else {
      if (!d.tempPass || String(d.tempPass).length < 6) return { ok: false, error: 'Nhân viên mới cần mật khẩu tạm từ 6 ký tự' };
      var s3 = Utilities.getUuid();
      shN.appendRow([String(u.ma), u.ten, u.to || '', u.ca || '', u.chucDanh || '', role, u.trangThai || 'Đang làm', s3, hash_(s3, d.tempPass), 'Có', now_(), d.hoSo ? JSON.stringify(d.hoSo) : '']);
    }
    if (cur && d.tempPass) {
      if (String(d.tempPass).length < 6) return { ok: false, error: 'Mật khẩu tạm cần ít nhất 6 ký tự' };
      var s4 = Utilities.getUuid();
      shN.getRange(cur._row, 8, 1, 4).setValues([[s4, hash_(s4, d.tempPass), 'Có', now_()]]);
      dropSessions_(String(u.ma));
    }
    audit_(me['Mã NV'], (cur ? 'Sửa' : 'Thêm') + ' tài khoản ' + u.ma + (d.tempPass ? ' (đặt mật khẩu tạm)' : ''));
    return { ok: true, users: emps_().map(pub_) };
  }
  if (a === 'saveMachines') {
    var ms = (d.machines || []).filter(function (m) { return m[0] && m[1]; }).map(function (m) { return [String(m[0]), String(m[1]), String(m[2] || ''), Number(m[3]) || 0]; });
    if (!ms.length) return { ok: false, error: 'Danh sách máy trống' };
    var shM = sheet_('May', MAY_HEAD);
    if (shM.getLastRow() > 1) shM.getRange(2, 1, shM.getLastRow() - 1, 4).clearContent();
    shM.getRange(2, 1, ms.length, 4).setValues(ms);
    audit_(me['Mã NV'], 'Cập nhật danh sách máy');
    return { ok: true, machines: machines_() };
  }
  return { ok: false, error: 'Yêu cầu không hợp lệ' };
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Dữ liệu không hợp lệ' }); }
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return out_(handle_(d)); } catch (err) { return out_({ ok: false, error: String(err) }); } finally { lock.releaseLock(); }
}

function doGet() { return ContentService.createTextOutput('Nhịp Xưởng: máy chủ hoạt động. Mọi dữ liệu cần đăng nhập trong app.'); }
