/**
 * Nhịp Xưởng – nhận dữ liệu từ app, ghi vào Google Sheet và trả dữ liệu cho màn quản lý.
 *
 * CÀI ĐẶT
 * 1. Mở Google Sheet > Tiện ích mở rộng > Apps Script, dán toàn bộ file này.
 * 2. Đổi KEY bên dưới thành một mã riêng của bạn (ví dụ "matai-keo-soi-2026"),
 *    rồi nhập đúng mã đó trong app: Dữ liệu và cài đặt > Mã bảo mật.
 * 3. Triển khai > Tùy chọn triển khai mới > Ứng dụng web
 *    (Thực thi với tư cách: Tôi; Người có quyền truy cập: Bất kỳ ai) > Triển khai.
 * 4. Sao chép URL ứng dụng web (…/exec) dán vào app.
 * Mỗi lần sửa file này phải Triển khai > Quản lý triển khai > sửa > Phiên bản mới.
 *
 * Trang tính tự tạo: DungMay, SanLuong, Checklist, TheBatThuong, GoiBaoTri, XuLyThe, KiemTra.
 * Ảnh chụp được lưu vào thư mục Google Drive "Nhịp Xưởng - Ảnh", ô "Ảnh" chứa link.
 */
var KEY = 'doi-ma-nay';
var SHEET_ID = ''; // để trống nếu script mở từ Tiện ích mở rộng của Sheet; nếu tạo script riêng thì dán ID của Sheet vào đây
var PHOTO_FOLDER = 'Nhịp Xưởng - Ảnh';
var SHEETS = ['DungMay', 'SanLuong', 'Checklist', 'TheBatThuong', 'GoiBaoTri', 'XuLyThe'];

function ss_() {
  return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function folder_() {
  var it = DriveApp.getFoldersByName(PHOTO_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PHOTO_FOLDER);
}

function savePhoto_(dataUrl, name) {
  var m = String(dataUrl).match(/^data:(image\/[a-z]+);base64,(.+)$/);
  if (!m) return '';
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name + '.jpg');
  var f = folder_().createFile(blob);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return f.getUrl();
}

function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  if (KEY && data.key !== KEY) return json_({ ok: false, error: 'Sai mã bảo mật' });
  var batches = data.batches || [data];
  var ss = ss_();
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    batches.forEach(function (b) {
      if (!b || !b.sheet || !b.rows || !b.rows.length) return;
      var name = String(b.sheet).replace(/[^\wÀ-ỹ ]/g, '').slice(0, 40) || 'Khac';
      var sh = ss.getSheetByName(name) || ss.insertSheet(name);
      var lastCol = sh.getLastColumn();
      var headers = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0] : [];
      b.rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (headers.indexOf(k) < 0) headers.push(k); }); });
      sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sh.setFrozenRows(1);
      var idCol = headers.indexOf('Mã bản ghi') + 1, seen = {};
      if (idCol && sh.getLastRow() > 1) {
        sh.getRange(2, idCol, sh.getLastRow() - 1, 1).getValues().forEach(function (v) { seen[v[0]] = true; });
      }
      var rows = b.rows.filter(function (r) { return !seen[r['Mã bản ghi']]; }).map(function (r) {
        if (r['Ảnh'] && String(r['Ảnh']).indexOf('data:image') === 0) r['Ảnh'] = savePhoto_(r['Ảnh'], name + '-' + r['Mã bản ghi']);
        return headers.map(function (h) { var v = r[h]; return v === undefined || v === null ? '' : v; });
      });
      if (rows.length) {
        var range = sh.getRange(sh.getLastRow() + 1, 1, rows.length, headers.length);
        range.setNumberFormat('@'); // giữ nguyên dạng chữ, không để Sheets tự đổi ngày giờ
        range.setValues(rows);
        ['Thời gian dừng (phút)', 'Sản lượng (kg)', 'Phế phẩm khởi động (kg)', 'Phế phẩm (kg)', 'Thời gian ca (phút)', 'Bảo trì có kế hoạch (phút)', 'Tốc độ lý tưởng (kg/phút)'].forEach(function (h) {
          var c = headers.indexOf(h) + 1;
          if (c) { var rg = sh.getRange(range.getRow(), c, rows.length, 1); rg.setNumberFormat('0.0#'); rg.setValues(rg.getValues().map(function (x) { var n = Number(String(x[0]).replace(',', '.')); return [isNaN(n) || x[0] === '' ? x[0] : n]; })); }
        });
      }
    });
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action !== 'data') return ContentService.createTextOutput('Nhịp Xưởng: kết nối hoạt động.');
  if (KEY && p.key !== KEY) return json_({ ok: false, error: 'Sai mã bảo mật' });
  var days = Number(p.days || 0), since = '';
  if (days > 0) since = Utilities.formatDate(new Date(Date.now() - days * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var ss = ss_(), out = { ok: true };
  SHEETS.forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh || sh.getLastRow() < 2) { out[name] = []; return; }
    var v = sh.getDataRange().getValues(), h = v.shift();
    out[name] = v.map(function (row) {
      var o = {};
      h.forEach(function (k, i) { var x = row[i]; o[k] = x instanceof Date ? Utilities.formatDate(x, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss') : x; });
      return o;
    }).filter(function (o) {
      if (!since || name === 'XuLyThe' || name === 'TheBatThuong') return true;
      return String(o['Ngày'] || o['Thời điểm'] || '').slice(0, 10) >= since;
    });
  });
  return json_(out);
}
