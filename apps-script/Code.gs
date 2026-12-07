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
var DATA_SHEETS = ['DungMay', 'SanLuong', 'Checklist', 'TheBatThuong', 'GoiBaoTri', 'XuLyThe', 'PhieuCongViec'];
var WORKER_SHEETS = ['DungMay', 'SanLuong', 'Checklist', 'TheBatThuong', 'GoiBaoTri', 'KiemTra'];
var EMP_HEAD = ['Mã NV', 'Họ tên', 'Tổ', 'Ca', 'Chức danh', 'Vai trò', 'Trạng thái', 'Muối', 'Mật khẩu (băm)', 'Phải đổi mật khẩu', 'Cập nhật', 'Hồ sơ'];
var MAY_HEAD = ['Mã máy', 'Tên máy', 'Khu', 'Tốc độ lý tưởng (kg/phút)'];
var SESSION_DAYS = 30;
var TZ = 'Asia/Ho_Chi_Minh';
var WO_HEAD = ['Mã phiếu', 'Nguồn', 'Máy', 'Cụm', 'Mô tả', 'Người báo', 'Giờ tạo', 'Trạng thái', 'Người nhận', 'Giờ nhận', 'Giờ xong', 'Chờ nhận (phút)', 'Sửa (phút)', 'Ghi chú xử lý', 'Mã nguồn'];
var PM_HEAD = ['Mã PM', 'Máy', 'Cụm', 'Nội dung', 'Chu kỳ (ngày)', 'Lần làm gần nhất', 'Ghép lúc đổi màu', 'Người làm gần nhất'];
var CFG_HEAD = ['Khóa', 'Giá trị'];

function ss_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet(); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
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
  var since = days > 0 ? Utilities.formatDate(new Date(Date.now() - days * 86400000), TZ, 'yyyy-MM-dd') : '';
  var ss = ss_(), out = { ok: true };
  DATA_SHEETS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) { out[name] = []; return; }
    var v = sh.getDataRange().getValues(), h = v.shift();
    out[name] = v.map(function (row) { var o = {}; h.forEach(function (k, i) { var x = row[i]; o[k] = x instanceof Date ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd HH:mm:ss') : x; }); return o; })
      .filter(function (o) { return !since || name === 'XuLyThe' || name === 'TheBatThuong' || name === 'PhieuCongViec' || String(o['Ngày'] || o['Thời điểm'] || '').slice(0, 10) >= since; });
  });
  return out;
}

/* ---------- bảng chung ---------- */
function rows_(name, head) {
  var sh = sheet_(name, head);
  if (sh.getLastRow() < 2) return [];
  var v = sh.getRange(1, 1, sh.getLastRow(), Math.max(sh.getLastColumn(), head.length)).getValues(), h = v.shift();
  return v.map(function (r, i) { var o = { _row: i + 2 }; h.forEach(function (k, j) { var x = r[j]; o[k] = x instanceof Date ? Utilities.formatDate(x, TZ, 'yyyy-MM-dd HH:mm:ss') : x; }); return o; });
}
function setCells_(name, head, row, obj) {
  var sh = sheet_(name, head);
  Object.keys(obj).forEach(function (k) { var c = head.indexOf(k) + 1; if (c) sh.getRange(row, c).setNumberFormat('@').setValue(obj[k]); });
}
function cfgGet_(k, def) { var r = rows_('CaiDat', CFG_HEAD).filter(function (x) { return x['Khóa'] === k; })[0]; return r ? String(r['Giá trị']) : def; }
function cfgSet_(k, v) { var r = rows_('CaiDat', CFG_HEAD).filter(function (x) { return x['Khóa'] === k; })[0]; if (r) setCells_('CaiDat', CFG_HEAD, r._row, { 'Giá trị': v }); else sheet_('CaiDat', CFG_HEAD).appendRow([k, v]); }
function mins_(a, b) { var t1 = new Date(String(a).replace(' ', 'T') + '+07:00'), t2 = new Date(String(b).replace(' ', 'T') + '+07:00'); return Math.round((t2 - t1) / 6000) / 10; }
function canMaint_(e) { return e['Vai trò'] === 'quan_ly' || e['Tổ'] === 'Tổ bảo trì'; }

/* ---------- cảnh báo email ---------- */
function alertTo_() { var v = cfgGet_('Email nhận cảnh báo', ''); return v || Session.getEffectiveUser().getEmail(); }
function mail_(subject, lines) {
  try {
    if (cfgGet_('Bật cảnh báo email', 'Có') !== 'Có') return;
    MailApp.sendEmail({ to: alertTo_(), subject: '[Nhịp Xưởng] ' + subject, body: lines.join('\n') + '\n\n— Gửi tự động từ app Nhịp Xưởng.' });
  } catch (err) { audit_('he-thong', 'Không gửi được email: ' + err); }
}

/* ---------- phiếu công việc bảo trì ---------- */
function newOrder_(src, may, cum, mota, nguoi, maNguon) {
  if (maNguon && rows_('PhieuCongViec', WO_HEAD).some(function (o) { return o['Mã nguồn'] === maNguon && o['Trạng thái'] !== 'Xong'; })) return null;
  var id = 'BT' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') + Math.floor(Math.random() * 10);
  var sh = sheet_('PhieuCongViec', WO_HEAD), r = sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, WO_HEAD.length).setNumberFormat('@').setValues([[id, src, may || '', cum || '', mota || '', nguoi || '', now_(), 'Mới', '', '', '', '', '', '', maNguon || '']]);
  return id;
}

/* ---------- lịch bảo trì có kế hoạch ---------- */
function pmSeed_() {
  var sh = sheet_('LichPM', PM_HEAD);
  if (sh.getLastRow() > 1) return;
  var d = Utilities.formatDate(new Date(Date.now() - 3 * 86400000), TZ, 'yyyy-MM-dd'), rows = [];
  ['Kéo sợi 1', 'Kéo sợi 2', 'Kéo sợi 3'].forEach(function (m, i) {
    var k = 'KS' + (i + 1);
    rows.push([k + '-LL', m, 'Lưới lọc', 'Thay lưới lọc, kiểm tra áp suất đầu đùn', 7, d, 'Có', '']);
    rows.push([k + '-GN', m, 'Đùn', 'Kiểm tra, siết đầu dây vòng gia nhiệt', 30, d, 'Có', '']);
    rows.push([k + '-CU', m, 'Cuộn', 'Vệ sinh cảm biến sức căng, bơm mỡ ổ bi', 14, d, 'Có', '']);
    rows.push([k + '-KG', m, 'Kéo giãn', 'Kiểm tra bề mặt trục lô, bôi trơn', 30, d, 'Không', '']);
    rows.push([k + '-LM', m, 'Làm mát', 'Vệ sinh vòi phun, xả cặn bể nước làm mát', 14, d, 'Có', '']);
  });
  sh.getRange(2, 1, rows.length, PM_HEAD.length).setNumberFormat('@').setValues(rows);
}
function pmList_() {
  pmSeed_();
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  return rows_('LichPM', PM_HEAD).filter(function (p) { return p['Mã PM']; }).map(function (p) {
    var last = String(p['Lần làm gần nhất']).slice(0, 10), cyc = Number(p['Chu kỳ (ngày)']) || 30;
    var due = last ? Utilities.formatDate(new Date(new Date(last + 'T00:00:00+07:00').getTime() + cyc * 86400000), TZ, 'yyyy-MM-dd') : today;
    var left = Math.round((new Date(due + 'T00:00:00+07:00') - new Date(today + 'T00:00:00+07:00')) / 86400000);
    return { id: String(p['Mã PM']), may: p['Máy'], cum: p['Cụm'], noiDung: p['Nội dung'], chuKy: cyc, lanCuoi: last, denHan: due, conLai: left, ghepDoiMau: p['Ghép lúc đổi màu'] === 'Có', nguoi: p['Người làm gần nhất'] || '' };
  });
}

/* ---------- việc chạy hẹn giờ ---------- */
function kiemTraDinhKy() {
  var now = new Date(), sent = JSON.parse(cfgGet_('Đã cảnh báo', '{}') || '{}'), changed = false;
  // 1. máy dừng quá 30 phút chưa chạy lại
  var last = {};
  rows_('DungMay', ['Mã bản ghi']).forEach(function (r) { if (r['Sự kiện'] === 'Bắt đầu dừng' || r['Sự kiện'] === 'Chạy lại') last[r['Máy']] = r; });
  Object.keys(last).forEach(function (m) {
    var r = last[m]; if (r['Sự kiện'] !== 'Bắt đầu dừng' || sent[r['Mã bản ghi']]) return;
    var t = new Date(String(r['Thời điểm']).replace(' ', 'T') + '+07:00');
    if (now - t > 30 * 60000 && now - t < 24 * 3600000) {
      mail_(m + ' đã dừng hơn 30 phút', ['Máy: ' + m, 'Bắt đầu dừng: ' + r['Thời điểm'], 'Nhóm tổn thất: ' + r['Nhóm tổn thất'], 'Lý do: ' + r['Lý do'], 'Người ghi: ' + r['Nhân viên'], 'Ghi chú: ' + (r['Ghi chú'] || '')]);
      sent[r['Mã bản ghi']] = 1; changed = true;
    }
  });
  // 2. PM đến hạn -> tạo phiếu
  pmList_().forEach(function (p) { if (p.conLai <= 0) newOrder_('Lịch PM', p.may, p.cum, p.noiDung + ' (đến hạn ' + p.denHan + ')', 'Hệ thống', 'PM:' + p.id); });
  if (changed) { var keep = {}; Object.keys(sent).slice(-300).forEach(function (k) { keep[k] = 1; }); cfgSet_('Đã cảnh báo', JSON.stringify(keep)); }
}

function baoCaoSang() {
  var y = Utilities.formatDate(new Date(Date.now() - 86400000), TZ, 'yyyy-MM-dd');
  var stops = rows_('DungMay', ['Mã bản ghi']).filter(function (r) { return r['Sự kiện'] === 'Chạy lại' && String(r['Thời điểm']).slice(0, 10) === y; });
  var sl = rows_('SanLuong', ['Mã bản ghi']).filter(function (r) { return String(r['Ngày']).slice(0, 10) === y; });
  var A_LOSS = ['Máy hỏng', 'Gá lắp và hiệu chỉnh', 'Chờ đợi', 'Không ổn định', 'Khác'], M = {};
  sl.forEach(function (r) { var m = M[r['Máy']] = M[r['Máy']] || { pl: 0, dn: 0, out: 0, rej: 0, rate: 0 }; m.pl += Number(r['Thời gian ca (phút)']) - Number(r['Bảo trì có kế hoạch (phút)'] || 0); m.out += Number(r['Sản lượng (kg)']); m.rej += Number(r['Phế phẩm khởi động (kg)'] || 0) + Number(r['Phế phẩm (kg)'] || 0); m.rate = Number(r['Tốc độ lý tưởng (kg/phút)']) || m.rate; });
  stops.forEach(function (r) { if (M[r['Máy']] && A_LOSS.indexOf(r['Nhóm tổn thất']) >= 0) M[r['Máy']].dn += Number(r['Thời gian dừng (phút)']) || 0; });
  var pct = function (x) { return isFinite(x) ? (Math.round(x * 1000) / 10) + '%' : '—'; };
  var lines = ['BÁO CÁO NGÀY ' + y, '', 'OEE từng máy (cần có sản lượng ca):'];
  Object.keys(M).sort().forEach(function (k) { var m = M[k], op = m.pl - m.dn, A = op / m.pl, P = m.out / (m.rate * op), Q = (m.out - m.rej) / m.out; lines.push('  ' + k + ': OEE ' + pct(A * P * Q) + ' (A ' + pct(A) + ', P ' + pct(P) + ', Q ' + pct(Q) + ')'); });
  if (!Object.keys(M).length) lines.push('  Chưa có máy nào ghi sản lượng hôm qua.');
  var by = {}; stops.forEach(function (r) { by[r['Lý do']] = (by[r['Lý do']] || 0) + (Number(r['Thời gian dừng (phút)']) || 0); });
  var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 3);
  lines.push('', 'Tổng: ' + stops.length + ' lần dừng, ' + Math.round(stops.reduce(function (s, r) { return s + (Number(r['Thời gian dừng (phút)']) || 0); }, 0)) + ' phút.', 'Top 3 lý do dừng:');
  top.forEach(function (k, i) { lines.push('  ' + (i + 1) + '. ' + k + ': ' + Math.round(by[k]) + ' phút'); });
  if (!top.length) lines.push('  Không có lần dừng nào được đóng.');
  var open = rows_('PhieuCongViec', WO_HEAD).filter(function (o) { return o['Mã phiếu'] && o['Trạng thái'] !== 'Xong'; });
  lines.push('', 'Phiếu bảo trì đang mở: ' + open.length);
  open.slice(0, 10).forEach(function (o) { lines.push('  ' + o['Mã phiếu'] + ' · ' + o['Máy'] + ' · ' + o['Cụm'] + ' · ' + o['Trạng thái'] + ' · ' + o['Mô tả']); });
  var due = pmList_().filter(function (p) { return p.conLai <= 2; });
  lines.push('', 'PM đến hạn trong 2 ngày: ' + due.length);
  due.slice(0, 10).forEach(function (p) { lines.push('  ' + p.may + ' · ' + p.cum + ' · ' + p.noiDung + ' · hạn ' + p.denHan); });
  mail_('Báo cáo ngày ' + y, lines);
}

/** Chạy hàm này MỘT LẦN trong trình chỉnh sửa (nút Chạy) để cấp quyền gửi email và tạo lịch tự chạy. */
function caiDatTuDong() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (['kiemTraDinhKy', 'baoCaoSang'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('kiemTraDinhKy').timeBased().everyMinutes(15).create();
  ScriptApp.newTrigger('baoCaoSang').timeBased().atHour(7).everyDays(1).inTimezone(TZ).create();
  pmSeed_();
  MailApp.sendEmail(alertTo_(), '[Nhịp Xưởng] Đã bật cảnh báo email', 'Cảnh báo máy dừng lâu, thẻ đỏ, gọi bảo trì, checklist bất thường và báo cáo 7 giờ sáng sẽ gửi về địa chỉ này.');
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
      b.rows.forEach(function (r) {
        if (name === 'TheBatThuong' && r['Loại thẻ'] === 'Thẻ đỏ') {
          var id = newOrder_('Thẻ đỏ', r['Máy'], r['Cụm'], r['Mô tả'], me['Họ tên'], r['Mã bản ghi']);
          if (id) mail_('Thẻ đỏ ' + r['Máy'] + ' · ' + r['Cụm'], ['Phiếu: ' + id, 'Máy: ' + r['Máy'], 'Cụm: ' + r['Cụm'], 'Mô tả: ' + (r['Mô tả'] || ''), 'Người báo: ' + me['Họ tên'] + ' (' + me['Mã NV'] + ')', r['Ảnh'] && String(r['Ảnh']).indexOf('http') === 0 ? 'Ảnh: ' + r['Ảnh'] : '']);
        }
        if (name === 'GoiBaoTri') {
          var id2 = newOrder_('Gọi bảo trì', r['Máy'], '', r['Lý do'] || 'Gọi bảo trì khi máy dừng', me['Họ tên'], r['Mã bản ghi']);
          if (id2) mail_('Gọi bảo trì: ' + r['Máy'], ['Phiếu: ' + id2, 'Máy: ' + r['Máy'], 'Lý do dừng: ' + (r['Lý do'] || ''), 'Người gọi: ' + me['Họ tên'] + ' (' + me['Mã NV'] + ')']);
        }
      });
      if (name === 'Checklist') {
        var ng = b.rows.filter(function (r) { return r['Kết quả'] !== 'Đạt'; });
        if (ng.length) mail_('Checklist bất thường: ' + b.rows[0]['Máy'], ['Máy: ' + b.rows[0]['Máy'], 'Người kiểm: ' + me['Họ tên'], 'Hạng mục bất thường:'].concat(ng.map(function (r) { return '  · ' + r['Hạng mục'] + ' (' + r['Loại việc'] + ')'; })));
      }
    });
    return { ok: true };
  }

  if (a === 'pmDue') return { ok: true, pm: pmList_().filter(function (p) { return p.conLai <= 3; }) };

  if (a === 'orders' || a === 'orderUpdate' || a === 'pmList' || a === 'pmDone') {
    if (!canMaint_(me)) return { ok: false, error: 'Chỉ tổ bảo trì và quản lý dùng được chức năng này' };
    if (a === 'orderUpdate') {
      var o = rows_('PhieuCongViec', WO_HEAD).filter(function (x) { return x['Mã phiếu'] === d.id; })[0];
      if (!o) return { ok: false, error: 'Không tìm thấy phiếu' };
      if (d.step === 'nhan' && o['Trạng thái'] === 'Mới') setCells_('PhieuCongViec', WO_HEAD, o._row, { 'Trạng thái': 'Đang sửa', 'Người nhận': me['Họ tên'], 'Giờ nhận': now_(), 'Chờ nhận (phút)': String(mins_(o['Giờ tạo'], now_())) });
      else if (d.step === 'xong' && o['Trạng thái'] !== 'Xong') {
        var start = o['Giờ nhận'] || now_();
        setCells_('PhieuCongViec', WO_HEAD, o._row, { 'Trạng thái': 'Xong', 'Người nhận': o['Người nhận'] || me['Họ tên'], 'Giờ nhận': start, 'Giờ xong': now_(), 'Sửa (phút)': String(mins_(start, now_())), 'Ghi chú xử lý': d.ghiChu || '' });
        if (String(o['Mã nguồn']).indexOf('PM:') === 0) { var pm = rows_('LichPM', PM_HEAD).filter(function (x) { return 'PM:' + x['Mã PM'] === o['Mã nguồn']; })[0]; if (pm) setCells_('LichPM', PM_HEAD, pm._row, { 'Lần làm gần nhất': now_().slice(0, 10), 'Người làm gần nhất': me['Họ tên'] }); }
        if (o['Nguồn'] === 'Thẻ đỏ' && o['Mã nguồn']) writeRows_('XuLyThe', [{ 'Mã bản ghi': 'x' + o['Mã phiếu'], 'Thời điểm': now_(), 'Nhân viên': me['Họ tên'], 'Mã NV': String(me['Mã NV']), 'Mã thẻ': o['Mã nguồn'], 'Máy': o['Máy'], 'Cụm': o['Cụm'] }]);
      }
    }
    if (a === 'pmDone') {
      var p2 = rows_('LichPM', PM_HEAD).filter(function (x) { return String(x['Mã PM']) === d.id; })[0];
      if (!p2) return { ok: false, error: 'Không tìm thấy hạng mục PM' };
      setCells_('LichPM', PM_HEAD, p2._row, { 'Lần làm gần nhất': now_().slice(0, 10), 'Người làm gần nhất': me['Họ tên'] });
      rows_('PhieuCongViec', WO_HEAD).filter(function (x) { return x['Mã nguồn'] === 'PM:' + d.id && x['Trạng thái'] !== 'Xong'; }).forEach(function (x) { setCells_('PhieuCongViec', WO_HEAD, x._row, { 'Trạng thái': 'Xong', 'Người nhận': me['Họ tên'], 'Giờ xong': now_(), 'Ghi chú xử lý': d.ghiChu || 'Làm theo lịch PM' }); });
      writeRows_('PMDaLam', [{ 'Mã bản ghi': 'pm' + Date.now(), 'Thời điểm': now_(), 'Nhân viên': me['Họ tên'], 'Mã NV': String(me['Mã NV']), 'Mã PM': d.id, 'Máy': p2['Máy'], 'Cụm': p2['Cụm'], 'Nội dung': p2['Nội dung'], 'Ghi chú': d.ghiChu || '' }]);
    }
    var since = Utilities.formatDate(new Date(Date.now() - 30 * 86400000), TZ, 'yyyy-MM-dd');
    return { ok: true, orders: rows_('PhieuCongViec', WO_HEAD).filter(function (x) { return x['Mã phiếu'] && (x['Trạng thái'] !== 'Xong' || String(x['Giờ xong']).slice(0, 10) >= since); }).map(function (x) { delete x._row; return x; }).reverse(), pm: pmList_() };
  }

  if (!mgr) return { ok: false, error: 'Chỉ quản lý mới dùng được chức năng này' };

  if (a === 'alertCfg') {
    if (d.set) { cfgSet_('Email nhận cảnh báo', String(d.email || '').trim()); cfgSet_('Bật cảnh báo email', d.on ? 'Có' : 'Không'); }
    return { ok: true, email: cfgGet_('Email nhận cảnh báo', ''), defaultEmail: Session.getEffectiveUser().getEmail(), on: cfgGet_('Bật cảnh báo email', 'Có') === 'Có', triggers: ScriptApp.getProjectTriggers().length };
  }
  if (a === 'pmSave') {
    var it = d.item || {}, list2 = rows_('LichPM', PM_HEAD), cur2 = list2.filter(function (x) { return String(x['Mã PM']) === String(it.id); })[0];
    var row = [String(it.id), it.may, it.cum, it.noiDung, Number(it.chuKy) || 30, it.lanCuoi || '', it.ghepDoiMau ? 'Có' : 'Không', cur2 ? cur2['Người làm gần nhất'] : ''];
    if (!it.id || !it.may || !it.noiDung) return { ok: false, error: 'Cần mã, máy và nội dung' };
    if (cur2) sheet_('LichPM', PM_HEAD).getRange(cur2._row, 1, 1, PM_HEAD.length).setNumberFormat('@').setValues([row]); else sheet_('LichPM', PM_HEAD).appendRow(row);
    return { ok: true, pm: pmList_() };
  }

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
