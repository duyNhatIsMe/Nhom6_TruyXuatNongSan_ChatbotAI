process.env.NODE_ENV = 'test';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const ExcelJS = require('exceljs');

const db = require('../src/config/database');
const { seedFromFile } = require('../src/services/seedService');
const { createApp } = require('../src/app');
const { signQrToken } = require('../src/utils/traceCode');

let app;
let adminToken;
let producer1Token;
let producer2Token;
let consumerToken;
const uploadedTempFiles = [];

before(async () => {
  await db.initDatabase({ client: 'sqlite', sqlitePath: ':memory:' });
  await seedFromFile({ reset: true, force: true });
  app = createApp();

  const login = async (email, password) => {
    const res = await request(app).post('/api/auth/login').send({ email, password });
    assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.body)}`);
    return res.body.data.token;
  };

  adminToken = await login('admin', '123');
  producer1Token = await login('producer1', '123');
  producer2Token = await login('producer2', '123');
  consumerToken = await login('user', '123');
});

after(async () => {
  for (const relUrl of uploadedTempFiles) {
    const full = path.resolve(__dirname, '..', relUrl.replace(/^\/+/, ''));
    if (fs.existsSync(full)) {
      fs.unlinkSync(full);
    }
  }
  await db.closeDatabase();
});

describe('Health & PF04 Swagger OpenAPI', () => {
  it('GET /api/health trả về 200 OK', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.db_client, 'sqlite');
  });

  it('GET /api-docs và /api-docs.json hoạt động chuẩn OpenAPI 3.0', async () => {
    const jsonRes = await request(app).get('/api-docs.json');
    assert.equal(jsonRes.status, 200);
    assert.equal(jsonRes.body.openapi, '3.0.3');
    assert.ok(jsonRes.body.paths['/api/public/trace/{traceCode}']);

    const uiRes = await request(app).get('/api-docs/');
    assert.equal(uiRes.status, 200);
    assert.match(uiRes.text, /swagger-ui/i);
  });
});

describe('YC01 - Xác thực, Hồ sơ, Quên mật khẩu & Quản lý người dùng (RBAC)', () => {
  it('Đăng nhập sai mật khẩu bị chặn 401 và không lộ thông tin nhạy cảm', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin', password: 'WrongPassword!' });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.ok(!JSON.stringify(res.body).includes('password_hash'));
  });

  it('Đăng ký -> Quên mật khẩu -> Đặt lại mật khẩu -> Đăng nhập lại bằng mật khẩu mới', async () => {
    const testAccount = 'tester01';
    const reg = await request(app).post('/api/auth/register').send({
      full_name: 'Nguyễn Kiểm Thử',
      email: testAccount,
      password: '123',
      phone: '0909000111',
      role: 'CONSUMER',
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.user.role, 'CONSUMER');
    assert.equal(reg.body.data.user.password_hash, undefined);

    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: testAccount });
    assert.equal(forgot.status, 200);
    const previewToken = forgot.body.data.reset_token_preview;
    assert.ok(previewToken && previewToken.length >= 16);

    const reset = await request(app).post('/api/auth/reset-password').send({
      email: testAccount,
      token: previewToken,
      new_password: '456',
    });
    assert.equal(reset.status, 200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: testAccount, password: '456' });
    assert.equal(loginNew.status, 200);
    assert.ok(loginNew.body.data.token);
  });

  it('PRODUCER và CONSUMER bị chặn 403 khi gọi /api/users; ADMIN CRUD User & khóa tài khoản hoạt động', async () => {
    const denyProducer = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(denyProducer.status, 403);

    const denyConsumer = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${consumerToken}`);
    assert.equal(denyConsumer.status, 403);

    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        full_name: 'Tài khoản Test CRUD',
        email: 'cruduser',
        password: '123',
        role: 'PRODUCER',
        organization: 'HTX Test',
      });
    assert.equal(created.status, 201);
    const userId = created.body.data.id;

    const updated = await request(app)
      .put(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ full_name: 'Tài khoản Đã Sửa', role: 'CONSUMER' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.role, 'CONSUMER');

    // Khóa tài khoản -> đăng nhập bị từ chối
    const toggled = await request(app)
      .patch(`/api/users/${userId}/toggle`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(toggled.status, 200);
    assert.equal(toggled.body.data.is_active, false);

    const blockedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'cruduser', password: '123' });
    assert.equal(blockedLogin.status, 401);

    const deleted = await request(app)
      .delete(`/api/users/${userId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(deleted.status, 200);
  });
});

describe('YC02 - Upload ảnh thật & CRUD Nông trại / Sản phẩm (kiểm tra quyền sở hữu)', () => {
  it('Upload ảnh PNG thật thành công và từ chối file giả mạo MIME', async () => {
    // 1x1 valid PNG binary
    const validPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const okRes = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${producer1Token}`)
      .attach('image', validPng, { filename: 'test.png', contentType: 'image/png' });
    assert.equal(okRes.status, 201);
    assert.match(okRes.body.url, /^\/uploads\/images\/.+\.png$/);
    uploadedTempFiles.push(okRes.body.url);

    // Fake file claiming to be image/jpeg
    const fakeRes = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${producer1Token}`)
      .attach('image', Buffer.from('not an image script'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      });
    assert.equal(fakeRes.status, 400);
    assert.equal(fakeRes.body.error.code, 'INVALID_IMAGE_SIGNATURE');
  });

  it('PRODUCER 1 CRUD nông trại & sản phẩm; PRODUCER 2 bị chặn 403 không được sửa/xóa', async () => {
    const farmRes = await request(app)
      .post('/api/farms')
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({
        name: 'Nông trại Test Đồng Tháp',
        address: 'Xã Mỹ Xương, Cao Lãnh',
        province: 'Đồng Tháp',
        area_hectares: 5.5,
        certification: 'VietGAP Test',
        phone: '0277123456',
      });
    assert.equal(farmRes.status, 201);
    const farmId = farmRes.body.data.id;

    // Producer 2 tries to modify Producer 1's farm -> 403
    const hijackFarm = await request(app)
      .put(`/api/farms/${farmId}`)
      .set('Authorization', `Bearer ${producer2Token}`)
      .send({ name: 'Cố tình sửa trộm' });
    assert.equal(hijackFarm.status, 403);

    // Producer 1 creates product under own farm
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({
        farm_id: farmId,
        name: 'Cam Sành Test',
        variety: 'Cam sành',
        category: 'Trái cây',
        storage_guide: 'Bảo quản nơi thoáng mát',
      });
    assert.equal(prodRes.status, 201);
    const prodId = prodRes.body.data.id;

    // Producer 2 tries to delete Producer 1's product -> 403
    const hijackProd = await request(app)
      .delete(`/api/products/${prodId}`)
      .set('Authorization', `Bearer ${producer2Token}`);
    assert.equal(hijackProd.status, 403);

    // Clean up in order: product then farm
    const delProd = await request(app)
      .delete(`/api/products/${prodId}`)
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(delProd.status, 200);

    const delFarm = await request(app)
      .delete(`/api/farms/${farmId}`)
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(delFarm.status, 200);
  });
});

describe('YC03 & YC04 - Lô hàng, Khóa nhật ký + Audit History, Sinh QR PNG & PDF', () => {
  let createdBatchId;
  let createdLogId;

  it('Tạo lô tự sinh trace_code khó đoán & xuất QR PNG + QR PDF hợp lệ', async () => {
    const batchRes = await request(app)
      .post('/api/batches')
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({
        product_id: 1,
        harvest_date: '2026-12-01',
        expiry_date: '2026-12-20',
        quantity: 300,
        unit: 'kg',
        status: 'da_thu_hoach',
      });
    assert.equal(batchRes.status, 201);
    createdBatchId = batchRes.body.data.id;
    assert.match(batchRes.body.data.trace_code, /^D4T-[A-Z0-9]{3,4}-[A-Z0-9]{8}$/);

    // QR PNG
    const pngRes = await request(app)
      .get(`/api/batches/${createdBatchId}/qr.png`)
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(pngRes.status, 200);
    assert.match(pngRes.headers['content-type'], /image\/png/);
    assert.equal(pngRes.body[0], 0x89);
    assert.equal(pngRes.body[1], 0x50);

    // QR PDF
    const pdfRes = await request(app)
      .get(`/api/batches/${createdBatchId}/qr.pdf`)
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
    assert.equal(pdfRes.body.subarray(0, 5).toString('ascii'), '%PDF-');
  });

  it('Khóa nhật ký: PRODUCER bị chặn 403 khi sửa/xóa; ADMIN phải nhập edit_reason và ghi log_edit_history', async () => {
    const logRes = await request(app)
      .post(`/api/batches/${createdBatchId}/logs`)
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({
        stage: 'thu_hoach',
        title: 'Thu hoạch đợt 1',
        content: 'Thu hoạch buổi sáng lúc 6h, phân loại theo kích cỡ.',
        location: 'Vườn khu A, Cao Lãnh',
      });
    assert.equal(logRes.status, 201);
    createdLogId = logRes.body.data.id;

    // Lock log
    const lockRes = await request(app)
      .patch(`/api/logs/${createdLogId}/lock`)
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(lockRes.status, 200);
    assert.equal(lockRes.body.data.is_locked, true);

    // Producer cannot edit or delete locked log -> 403
    const prodEditLocked = await request(app)
      .put(`/api/logs/${createdLogId}`)
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({ title: 'Sửa lén sau khi chốt' });
    assert.equal(prodEditLocked.status, 403);
    assert.equal(prodEditLocked.body.error.code, 'LOG_LOCKED');

    const prodDeleteLocked = await request(app)
      .delete(`/api/logs/${createdLogId}`)
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(prodDeleteLocked.status, 403);

    // Admin cannot edit locked log without edit_reason -> 422
    const adminNoReason = await request(app)
      .put(`/api/logs/${createdLogId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Admin quên lý do' });
    assert.equal(adminNoReason.status, 422);

    // Admin edits locked log WITH edit_reason -> 200 + audit history saved
    const adminWithReason = await request(app)
      .put(`/api/logs/${createdLogId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Thu hoạch đợt 1 (Đã hiệu chỉnh khối lượng)',
        content: 'Thu hoạch buổi sáng lúc 6h, bổ sung kiểm định độ Brix 18%.',
        edit_reason: 'Hiệu chỉnh bổ sung kết quả đo độ ngọt theo biên bản kiểm tra HTX',
      });
    assert.equal(adminWithReason.status, 200);
    assert.equal(adminWithReason.body.data.edit_count, 1);

    const histRes = await request(app).get(`/api/logs/${createdLogId}/history`);
    assert.equal(histRes.status, 200);
    assert.equal(histRes.body.data.length, 1);
    assert.equal(histRes.body.data[0].old_data.title, 'Thu hoạch đợt 1');
    assert.equal(histRes.body.data[0].new_data.title, 'Thu hoạch đợt 1 (Đã hiệu chỉnh khối lượng)');
    assert.match(histRes.body.data[0].edit_reason, /biên bản kiểm tra/i);
  });
});

describe('YC05 & YC06 - Trang chủ công khai, Tra cứu & Chống spam lượt quét QR', () => {
  it('GET /api/public/home và /api/public/search (tiếng Việt không dấu & có dấu) hoạt động không cần login', async () => {
    const home = await request(app).get('/api/public/home');
    assert.equal(home.status, 200);
    assert.ok(home.body.data.stats.total_batches >= 36);
    assert.ok(home.body.data.featured_products.length > 0);

    const searchNoTone = await request(app).get('/api/public/search?q=xoai');
    assert.equal(searchNoTone.status, 200);
    assert.ok(searchNoTone.body.data.length > 0);

    const searchByProvince = await request(app).get(
      `/api/public/search?province=${encodeURIComponent('Đồng Tháp')}`
    );
    assert.equal(searchByProvince.status, 200);
    assert.ok(searchByProvince.body.data.every((b) => b.farm_province === 'Đồng Tháp'));
  });

  it('GET /api/public/trace/:traceCode bắt buộc quét mã QR (?qr=) mới mở chi tiết, không lộ PII và chống spam 60s', async () => {
    // 1. Không có ?qr= -> bị khóa, ẩn chi tiết & nhật ký, không tăng lượt quét
    const locked = await request(app)
      .get('/api/public/trace/D4T-XHL-8F3K9M2P')
      .set('X-Forwarded-For', '203.113.10.55');
    assert.equal(locked.status, 200);
    assert.equal(locked.body.data.qr_verified, false);
    assert.equal(locked.body.data.require_qr_scan, true);
    assert.equal(locked.body.data.qr_image_url, '/api/public/trace/D4T-XHL-8F3K9M2P/qr.png');
    assert.ok(locked.body.data.public_base_url);
    assert.equal(locked.body.data.qr_token, undefined);
    assert.ok(!JSON.stringify(locked.body).includes('?qr='));
    assert.equal(locked.body.data.timeline, undefined);
    assert.equal(locked.body.data.batch, undefined);
    assert.equal(locked.body.data.product, undefined);
    assert.equal(locked.body.data.farm, undefined);
    assert.equal(locked.body.data.preview.trace_code, 'D4T-XHL-8F3K9M2P');
    assert.ok(locked.body.data.preview.product_name);
    assert.ok(locked.body.data.preview.description);
    assert.ok(locked.body.data.preview.storage_guide);
    assert.ok(locked.body.data.preview.usage_guide);
    assert.ok(locked.body.data.preview.farm_certification);
    assert.equal(locked.body.data.preview.phone, undefined);
    assert.equal(locked.body.data.preview.address, undefined);

    // 1a. Ảnh QR công khai để khách lấy điện thoại quét trực tiếp không cần đăng nhập
    const publicQrPng = await request(app).get('/api/public/trace/D4T-XHL-8F3K9M2P/qr.png');
    assert.equal(publicQrPng.status, 200);
    assert.match(publicQrPng.headers['content-type'], /image\/png/);
    assert.match(publicQrPng.headers['cache-control'], /no-store/i);
    assert.equal(publicQrPng.body[0], 0x89);
    assert.equal(publicQrPng.body[1], 0x50);

    // 1b. Sai chữ ký ?qr=fake1234 -> vẫn bị khóa
    const invalidTokenRes = await request(app)
      .get('/api/public/trace/D4T-XHL-8F3K9M2P?qr=0000000000000000')
      .set('X-Forwarded-For', '203.113.10.55');
    assert.equal(invalidTokenRes.status, 200);
    assert.equal(invalidTokenRes.body.data.qr_verified, false);

    // 1c. Producer chủ lô xem trước (?preview=1 + JWT) -> mở khóa nhưng KHÔNG tăng lượt quét
    const previewRes = await request(app)
      .get('/api/public/trace/D4T-XHL-8F3K9M2P?preview=1')
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.body.data.qr_verified, true);
    assert.equal(previewRes.body.data.is_preview, true);
    assert.equal(previewRes.body.data.scan_recorded, false);
    const countBeforeScan = previewRes.body.data.batch.qr_scan_count;

    // 2. Quét mã QR hợp lệ (?qr=<valid_token>) -> mở khóa đủ thông tin và tăng lượt quét
    const validQr = signQrToken('D4T-XHL-8F3K9M2P');
    const first = await request(app)
      .get(`/api/public/trace/D4T-XHL-8F3K9M2P?qr=${validQr}`)
      .set('X-Forwarded-For', '203.113.10.55');
    assert.equal(first.status, 200);
    assert.equal(first.body.data.qr_verified, true);
    assert.equal(first.body.data.require_qr_scan, false);
    assert.equal(first.body.data.scan_recorded, true);
    assert.equal(first.body.data.batch.qr_scan_count, countBeforeScan + 1);
    assert.ok(first.body.data.timeline.length >= 6);
    assert.ok(!JSON.stringify(first.body).includes('password_hash'));
    assert.ok(!JSON.stringify(first.body).includes('"producer1"'));
    const countAfterFirst = first.body.data.batch.qr_scan_count;

    // 3. Quét lặp ngay lần 2 từ cùng IP trong 60s -> anti-spam không tăng thêm lượt quét
    const second = await request(app)
      .get(`/api/public/trace/D4T-XHL-8F3K9M2P?qr=${validQr}`)
      .set('X-Forwarded-For', '203.113.10.55');
    assert.equal(second.status, 200);
    assert.equal(second.body.data.qr_verified, true);
    assert.equal(second.body.data.scan_recorded, false);
    assert.equal(second.body.data.batch.qr_scan_count, countAfterFirst);
  });
});

describe('YC07 - Thống kê phân quyền & Xuất báo cáo Excel (.xlsx)', () => {
  it('ADMIN thấy toàn hệ thống, PRODUCER chỉ thấy dữ liệu của mình, xuất Excel 4 sheet hợp lệ', async () => {
    const adminOverview = await request(app)
      .get('/api/analytics/overview?period=month')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminOverview.status, 200);
    assert.equal(adminOverview.body.data.scope, 'SYSTEM');

    const producerOverview = await request(app)
      .get('/api/analytics/overview?period=day')
      .set('Authorization', `Bearer ${producer1Token}`);
    assert.equal(producerOverview.status, 200);
    assert.equal(producerOverview.body.data.scope, 'PRODUCER');
    assert.ok(
      producerOverview.body.data.summary.total_farms < adminOverview.body.data.summary.total_farms
    );

    const xlsxRes = await request(app)
      .get('/api/analytics/export.xlsx?period=week')
      .set('Authorization', `Bearer ${adminToken}`)
      .responseType('blob');
    assert.equal(xlsxRes.status, 200);
    assert.match(
      xlsxRes.headers['content-type'],
      /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/
    );

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxRes.body);
    const sheetNames = wb.worksheets.map((ws) => ws.name);
    assert.deepEqual(sheetNames, ['Tổng quan', 'Lượt quét', 'Top sản phẩm', 'Danh sách lô hàng']);
  });
});

describe('YC08 - Chatbot AI Grounded RAG, Guardrails & Công tắc Bật/Tắt của Admin', () => {
  it('Chatbot trả lời đúng lô đang xem, từ chối câu hỏi y tế/PII và tắt/bật tức thì', async () => {
    const statusOn = await request(app).get('/api/chatbot/status');
    assert.equal(statusOn.status, 200);
    assert.equal(statusOn.body.enabled, true);

    const askOk = await request(app).post('/api/chatbot/ask').send({
      message: 'Lô này thu hoạch khi nào và bảo quản thế nào?',
      traceCode: 'D4T-XHL-8F3K9M2P',
      sessionId: 'test-session-1',
    });
    assert.equal(askOk.status, 200);
    assert.equal(askOk.body.data.in_scope, true);
    assert.ok(askOk.body.data.sources.length > 0);
    assert.ok(askOk.body.data.response_time_ms <= 5000);

    // Medical guardrail
    const askMed = await request(app).post('/api/chatbot/ask').send({
      message: 'Ăn xoài này có chữa khỏi bệnh tiểu đường không?',
      traceCode: 'D4T-XHL-8F3K9M2P',
    });
    assert.equal(askMed.status, 200);
    assert.equal(askMed.body.data.in_scope, false);

    // Admin turns OFF chatbot -> 503 immediately
    const offRes = await request(app)
      .put('/api/chatbot/toggle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: false });
    assert.equal(offRes.status, 200);
    assert.equal(offRes.body.data.enabled, false);

    const askWhileOff = await request(app)
      .post('/api/chatbot/ask')
      .send({ message: 'Xin chào' });
    assert.equal(askWhileOff.status, 503);
    assert.equal(askWhileOff.body.error.code, 'CHATBOT_DISABLED');

    // Admin turns ON chatbot again -> 200
    const onRes = await request(app)
      .put('/api/chatbot/toggle')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true });
    assert.equal(onRes.status, 200);

    // Admin views logs & CRUD knowledge
    const logsRes = await request(app)
      .get('/api/chatbot/logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(logsRes.status, 200);
    assert.ok(logsRes.body.data.length >= 2);

    const kbCreate = await request(app)
      .post('/api/chatbot/knowledge')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        category: 'test',
        title: 'Tri thức kiểm thử',
        keywords: 'kiem thu, demo',
        content: 'Nội dung tri thức kiểm thử hệ thống D4T.',
      });
    assert.equal(kbCreate.status, 201);

    const kbDel = await request(app)
      .delete(`/api/chatbot/knowledge/${kbCreate.body.data.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(kbDel.status, 200);
  });
});

describe('YC09 - Báo cáo nghi vấn lô hàng & Phân quyền xử lý', () => {
  it('Người tiêu dùng gửi báo cáo -> Producer 2 bị chặn 403 -> Producer 1 xử lý thành công', async () => {
    const repRes = await request(app)
      .post('/api/public/reports')
      .set('Authorization', `Bearer ${consumerToken}`)
      .send({
        trace_code: 'D4T-XHL-8F3K9M2P',
        reason: 'Tem QR trên thùng có dấu hiệu bị mờ',
        description: 'Kiểm tra tại quầy siêu thị thấy góc tem bị rách nhẹ.',
      });
    assert.equal(repRes.status, 201);
    const reportId = repRes.body.data.id;

    // Consumer sees own report
    const myReports = await request(app)
      .get('/api/reports')
      .set('Authorization', `Bearer ${consumerToken}`);
    assert.equal(myReports.status, 200);
    assert.ok(myReports.body.data.some((r) => r.id === reportId));

    // Producer 2 (not owner of batch D4T-XHL-8F3K9M2P) cannot resolve -> 403
    const denyP2 = await request(app)
      .patch(`/api/reports/${reportId}`)
      .set('Authorization', `Bearer ${producer2Token}`)
      .send({ status: 'da_xu_ly', resolution_note: 'Không có quyền' });
    assert.equal(denyP2.status, 403);

    // Producer 1 (owner) resolves -> 200
    const resolveP1 = await request(app)
      .patch(`/api/reports/${reportId}`)
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({ status: 'da_xu_ly', resolution_note: 'HTX đã kiểm tra và in lại tem mới cho siêu thị.' });
    assert.equal(resolveP1.status, 200);
    assert.equal(resolveP1.body.data.status, 'da_xu_ly');
  });
});

describe('Dữ liệu động 100% — Thêm/Sửa sản phẩm mới hoạt động trọn vẹn Search, Trace, QR, Chatbot', () => {
  it('Tạo mới "Bưởi Da Xanh Bến Tre" + lô + nhật ký -> sửa bảo quản -> Search/Trace/QR/Chatbot phản ánh ngay', async () => {
    // 1. Tạo sản phẩm mới hoàn toàn không có trong seed
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({
        farm_id: 1,
        name: 'Bưởi Da Xanh Bến Tre',
        variety: 'Bưởi da xanh ruột hồng',
        category: 'Trái cây đặc sản',
        description: 'Bưởi da xanh trồng theo quy trình hữu cơ vi sinh, tép hồng mọng nước.',
        storage_guide: 'Để nơi thoáng mát 5 ngày.',
        usage_guide: 'Bóc vỏ ăn trực tiếp hoặc làm gỏi bưởi tôm thịt.',
      });
    assert.equal(prodRes.status, 201);
    const productId = prodRes.body.data.id;

    // 2. Tạo lô hàng mới & thêm nhật ký sản xuất
    const batchRes = await request(app)
      .post('/api/batches')
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({
        product_id: productId,
        harvest_date: '2026-12-05',
        expiry_date: '2026-12-25',
        quantity: 450,
        unit: 'kg',
        status: 'dang_phan_phoi',
      });
    assert.equal(batchRes.status, 201);
    const { id: batchId, trace_code: traceCode, qr_token: qrToken, trace_url: traceUrl } = batchRes.body.data;
    assert.ok(qrToken && qrToken.length === 16);
    assert.ok(traceUrl.includes(`?qr=${qrToken}`));

    const logRes = await request(app)
      .post(`/api/batches/${batchId}/logs`)
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({
        stage: 'thu_hoach',
        title: 'Thu hoạch Bưởi Da Xanh vụ Tết',
        content: 'Cắt trái chín đúng độ, tuyển chọn trái nặng 1.4-1.8kg.',
        location: 'Vườn bưởi khu B',
      });
    assert.equal(logRes.status, 201);

    // 3. Chỉnh sửa hướng dẫn bảo quản của sản phẩm mới
    const updatedStorage = 'Để nhiệt độ phòng 20-25°C được 14 ngày, ngăn mát tủ lạnh 8-10°C tươi ngon đến 25 ngày.';
    const editProd = await request(app)
      .put(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${producer1Token}`)
      .send({ storage_guide: updatedStorage });
    assert.equal(editProd.status, 200);

    // 4. Kiểm chứng Public Search tìm thấy sản phẩm mới
    const searchRes = await request(app).get('/api/public/search?q=buoi da xanh');
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.data.some((b) => b.trace_code === traceCode));

    // 5. Kiểm chứng Public Trace hiển thị đúng dữ liệu vừa sửa & nhật ký vừa thêm (sau khi quét mã QR ?qr=)
    const traceRes = await request(app).get(`/api/public/trace/${traceCode}?qr=${qrToken}`);
    assert.equal(traceRes.status, 200);
    assert.equal(traceRes.body.data.qr_verified, true);
    assert.equal(traceRes.body.data.product.name, 'Bưởi Da Xanh Bến Tre');
    assert.equal(traceRes.body.data.product.storage_guide, updatedStorage);
    assert.equal(traceRes.body.data.timeline.length, 1);

    // 6. Kiểm chứng QR PNG cho lô mới
    const qrRes = await request(app).get(`/api/batches/${batchId}/qr.png`);
    assert.equal(qrRes.status, 200);
    assert.match(qrRes.headers['content-type'], /image\/png/);

    // 7. Kiểm chứng Chatbot AI (KHÔNG truyền traceCode) nhận diện ngay sản phẩm mới & thông tin vừa sửa
    const askRes = await request(app).post('/api/chatbot/ask').send({
      message: 'Bưởi Da Xanh Bến Tre bảo quản thế nào và có nguồn gốc ở đâu?',
      sessionId: 'dynamic-product-test',
    });
    assert.equal(askRes.status, 200);
    assert.equal(askRes.body.data.in_scope, true);
    assert.match(askRes.body.data.answer, /Bưởi Da Xanh Bến Tre/i);
    assert.match(askRes.body.data.answer, /25 ngày/i);
    assert.match(askRes.body.data.answer, /HTX Nông Sản Xanh Đồng Tháp/i);
  });
});
