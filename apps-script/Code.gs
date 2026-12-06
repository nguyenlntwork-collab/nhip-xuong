/**
 * Nhịp Xưởng – nhận dữ liệu từ app và ghi vào Google Sheet.
 * Cách dùng: mở Google Sheet > Tiện ích mở rộng > Apps Script, dán toàn bộ file này,
 * rồi Triển khai > Tùy chọn triển khai mới > Ứng dụng web
 * (Thực thi với tư cách: Tôi; Người có quyền truy cập: Bất kỳ ai).
 * Mỗi loại dữ liệu tự tạo một trang tính riêng: DungMay, Checklist, TheBatThuong, GoiBaoTri, KiemTra.
 */
function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  var batches = data.batches || [data];
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    batches.forEach(function (b) {
      if (!b || !b.sheet || !b.rows || !b.rows.length) return;
      var sh = ss.getSheetByName(b.sheet) || ss.insertSheet(b.sheet);
      var lastCol = sh.getLastColumn();
      var headers = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0] : [];
      b.rows.forEach(function (r) {
        Object.keys(r).forEach(function (k) { if (headers.indexOf(k) < 0) headers.push(k); });
      });
      sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sh.setFrozenRows(1);
      // bỏ qua bản ghi đã có (tránh trùng khi app gửi lại)
      var idCol = headers.indexOf('Mã bản ghi') + 1, seen = {};
      if (idCol && sh.getLastRow() > 1) {
        sh.getRange(2, idCol, sh.getLastRow() - 1, 1).getValues().forEach(function (v) { seen[v[0]] = true; });
      }
      var rows = b.rows.filter(function (r) { return !seen[r['Mã bản ghi']]; })
        .map(function (r) { return headers.map(function (h) { return r[h] === undefined ? '' : r[h]; }); });
      if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
    });
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('Nhịp Xưởng: kết nối hoạt động.');
}
