const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'D4T Trace API — Truy xuất nguồn gốc nông sản bằng mã QR & Chatbot AI',
    version: '1.0.0',
    description:
      'Tài liệu RESTful API đầy đủ cho dự án Website truy xuất nguồn gốc nông sản bằng mã QR tích hợp chatbot AI (Nhóm 6 D4T - QL29-W, HUTECH). Bao gồm đầy đủ chức năng YC01–YC09 và PF04.',
  },
  servers: [
    { url: 'http://localhost:4000', description: 'Local Development Server' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string' },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', example: 'admin' },
          password: { type: 'string', example: '123' },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['full_name', 'email', 'password'],
        properties: {
          full_name: { type: 'string', example: 'Nguyễn Văn A' },
          email: { type: 'string', example: 'user01' },
          password: { type: 'string', example: '123' },
          phone: { type: 'string', example: '0909123456' },
          organization: { type: 'string', example: 'HTX Nông Nghiệp Xanh' },
          role: { type: 'string', enum: ['CONSUMER', 'PRODUCER'], default: 'CONSUMER' },
        },
      },
      FarmInput: {
        type: 'object',
        required: ['name', 'address', 'province'],
        properties: {
          name: { type: 'string' },
          address: { type: 'string' },
          province: { type: 'string' },
          area_hectares: { type: 'number' },
          certification: { type: 'string' },
          phone: { type: 'string' },
          description: { type: 'string' },
          image_url: { type: 'string' },
        },
      },
      ProductInput: {
        type: 'object',
        required: ['farm_id', 'name'],
        properties: {
          farm_id: { type: 'integer' },
          name: { type: 'string' },
          variety: { type: 'string' },
          category: { type: 'string' },
          description: { type: 'string' },
          storage_guide: { type: 'string' },
          usage_guide: { type: 'string' },
          image_url: { type: 'string' },
        },
      },
      BatchInput: {
        type: 'object',
        required: ['product_id'],
        properties: {
          product_id: { type: 'integer' },
          batch_number: { type: 'string' },
          harvest_date: { type: 'string', example: '2026-04-10' },
          expiry_date: { type: 'string', example: '2026-04-25' },
          quantity: { type: 'number', example: 500 },
          unit: { type: 'string', example: 'kg' },
          status: {
            type: 'string',
            enum: ['dang_canh_tac', 'da_thu_hoach', 'dang_phan_phoi', 'hoan_thanh', 'tam_dung'],
          },
          notes: { type: 'string' },
        },
      },
      ProductionLogInput: {
        type: 'object',
        required: ['stage', 'title', 'content'],
        properties: {
          stage: {
            type: 'string',
            enum: ['gieo_trong', 'cham_soc', 'thu_hoach', 'so_che', 'van_chuyen', 'phan_phoi'],
          },
          title: { type: 'string' },
          content: { type: 'string' },
          logged_at: { type: 'string', example: '2026-04-10 08:30:00' },
          location: { type: 'string' },
          image_url: { type: 'string' },
          edit_reason: {
            type: 'string',
            description: 'Bắt buộc khi ADMIN chỉnh sửa nhật ký đã chốt (is_locked = 1)',
          },
        },
      },
      ChatbotAskInput: {
        type: 'object',
        required: ['message'],
        properties: {
          message: { type: 'string', example: 'Lô này thu hoạch ngày nào và bảo quản ra sao?' },
          traceCode: { type: 'string', example: 'D4T-XHL-8F3K9M2P' },
          sessionId: { type: 'string', example: 'session-demo-01' },
        },
      },
      PublicReportInput: {
        type: 'object',
        required: ['reason'],
        properties: {
          batch_id: { type: 'integer' },
          trace_code: { type: 'string' },
          reporter_name: { type: 'string' },
          reporter_contact: { type: 'string' },
          reason: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
  },
  tags: [
    { name: 'YC01 - Auth & Users', description: 'Đăng ký, đăng nhập, quên mật khẩu, hồ sơ & quản trị người dùng' },
    { name: 'YC02 - Farms, Products & Upload', description: 'Quản lý nông trại, sản phẩm và tải ảnh thật' },
    { name: 'YC03 - Batches & Production Logs', description: 'Lô hàng, nhật ký 6 giai đoạn, chốt nhật ký & lịch sử sửa' },
    { name: 'YC04 - QR Generation', description: 'Sinh mã QR PNG và tem nhãn PDF tiếng Việt' },
    { name: 'YC05/06 - Public Trace & Search', description: 'Trang chủ công khai, tra cứu và truy xuất không cần đăng nhập' },
    { name: 'YC07 - Analytics & Excel', description: 'Báo cáo thống kê và xuất file Excel (.xlsx)' },
    { name: 'YC08 - Chatbot AI', description: 'Hỏi đáp bám dữ liệu truy xuất, quản trị bật/tắt, log và kho tri thức' },
    { name: 'YC09 - Batch Reports', description: 'Gửi và xử lý báo cáo nghi vấn lô hàng' },
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['YC05/06 - Public Trace & Search'],
        summary: 'Kiểm tra trạng thái máy chủ và CSDL',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['YC01 - Auth & Users'],
        summary: 'Đăng ký tài khoản mới (CONSUMER hoặc PRODUCER)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } },
        responses: { 201: { description: 'Đăng ký thành công' }, 409: { description: 'Email đã tồn tại' } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['YC01 - Auth & Users'],
        summary: 'Đăng nhập và nhận JWT token',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: { 200: { description: 'Đăng nhập thành công' }, 401: { description: 'Sai thông tin' } },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['YC01 - Auth & Users'],
        summary: 'Yêu cầu mã đặt lại mật khẩu',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { email: { type: 'string' } } } } } },
        responses: { 200: { description: 'Đã tạo mã đặt lại' } },
      },
    },
    '/api/auth/reset-password': {
      post: {
        tags: ['YC01 - Auth & Users'],
        summary: 'Đặt lại mật khẩu mới bằng token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'token', 'new_password'],
                properties: { email: { type: 'string' }, token: { type: 'string' }, new_password: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Đặt lại mật khẩu thành công' } },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['YC01 - Auth & Users'],
        summary: 'Lấy thông tin tài khoản hiện tại',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Thông tin hồ sơ' } },
      },
      put: {
        tags: ['YC01 - Auth & Users'],
        summary: 'Cập nhật hồ sơ cá nhân / đổi mật khẩu',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Cập nhật thành công' } },
      },
    },
    '/api/users': {
      get: {
        tags: ['YC01 - Auth & Users'],
        summary: '[ADMIN] Danh sách người dùng',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Danh sách người dùng' } },
      },
      post: {
        tags: ['YC01 - Auth & Users'],
        summary: '[ADMIN] Tạo người dùng mới',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Tạo thành công' } },
      },
    },
    '/api/users/{id}': {
      put: {
        tags: ['YC01 - Auth & Users'],
        summary: '[ADMIN] Cập nhật người dùng & phân quyền',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Cập nhật thành công' } },
      },
      delete: {
        tags: ['YC01 - Auth & Users'],
        summary: '[ADMIN] Xóa người dùng',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Đã xóa' } },
      },
    },
    '/api/users/{id}/toggle': {
      patch: {
        tags: ['YC01 - Auth & Users'],
        summary: '[ADMIN] Khóa / mở khóa tài khoản',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Đã đổi trạng thái' } },
      },
    },
    '/api/upload': {
      post: {
        tags: ['YC02 - Farms, Products & Upload'],
        summary: 'Tải ảnh thật (JPG/PNG/WebP <= 5MB)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } } },
            },
          },
        },
        responses: { 201: { description: 'Trả về { url: "/uploads/images/..." }' } },
      },
    },
    '/api/farms': {
      get: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Danh sách nông trại (theo quyền sở hữu)', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Tạo nông trại mới', security: [{ bearerAuth: [] }], requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/FarmInput' } } } }, responses: { 201: { description: 'Created' } } },
    },
    '/api/farms/{id}': {
      get: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Chi tiết nông trại', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      put: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Cập nhật nông trại', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      delete: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Xóa nông trại', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    '/api/products': {
      get: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Danh sách sản phẩm', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Tạo sản phẩm', security: [{ bearerAuth: [] }], requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' } } } }, responses: { 201: { description: 'Created' } } },
    },
    '/api/products/{id}': {
      get: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Chi tiết sản phẩm', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      put: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Cập nhật sản phẩm', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      delete: { tags: ['YC02 - Farms, Products & Upload'], summary: 'Xóa sản phẩm', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    '/api/batches': {
      get: { tags: ['YC03 - Batches & Production Logs'], summary: 'Danh sách lô hàng', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { tags: ['YC03 - Batches & Production Logs'], summary: 'Tạo lô hàng & tự sinh mã truy xuất QR khó đoán', security: [{ bearerAuth: [] }], requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/BatchInput' } } } }, responses: { 201: { description: 'Created' } } },
    },
    '/api/batches/{id}': {
      get: { tags: ['YC03 - Batches & Production Logs'], summary: 'Chi tiết lô hàng', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      put: { tags: ['YC03 - Batches & Production Logs'], summary: 'Cập nhật lô hàng', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      delete: { tags: ['YC03 - Batches & Production Logs'], summary: 'Xóa lô hàng', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    '/api/batches/{batchId}/logs': {
      get: { tags: ['YC03 - Batches & Production Logs'], summary: 'Danh sách nhật ký 6 giai đoạn của lô', security: [{ bearerAuth: [] }], parameters: [{ name: 'batchId', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      post: { tags: ['YC03 - Batches & Production Logs'], summary: 'Thêm nhật ký sản xuất', security: [{ bearerAuth: [] }], parameters: [{ name: 'batchId', in: 'path', required: true, schema: { type: 'integer' } }], requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductionLogInput' } } } }, responses: { 201: { description: 'Created' } } },
    },
    '/api/logs/{id}': {
      put: { tags: ['YC03 - Batches & Production Logs'], summary: 'Cập nhật nhật ký (nhật ký đã chốt chỉ ADMIN sửa & bắt buộc edit_reason)', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' }, 403: { description: 'Đã chốt' } } },
      delete: { tags: ['YC03 - Batches & Production Logs'], summary: 'Xóa nhật ký chưa chốt', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    '/api/logs/{id}/lock': {
      patch: { tags: ['YC03 - Batches & Production Logs'], summary: 'Chốt nhật ký sản xuất (is_locked = 1)', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Đã chốt' } } },
    },
    '/api/logs/{id}/history': {
      get: { tags: ['YC03 - Batches & Production Logs'], summary: 'Lịch sử chỉnh sửa (audit log) của nhật ký', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'Danh sách lịch sử sửa' } } },
    },
    '/api/batches/{id}/qr.png': {
      get: { tags: ['YC04 - QR Generation'], summary: 'Tải ảnh mã QR định dạng PNG', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'image/png' } } },
    },
    '/api/batches/{id}/qr.pdf': {
      get: { tags: ['YC04 - QR Generation'], summary: 'Xuất tem nhãn in ấn định dạng PDF', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'application/pdf' } } },
    },
    '/api/public/home': {
      get: { tags: ['YC05/06 - Public Trace & Search'], summary: 'Dữ liệu tổng quan trang chủ công khai', responses: { 200: { description: 'OK' } } },
    },
    '/api/public/search': {
      get: {
        tags: ['YC05/06 - Public Trace & Search'],
        summary: 'Tra cứu lô hàng theo mã lô, sản phẩm, nông trại, tỉnh, danh mục',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'province', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Kết quả tra cứu' } },
      },
    },
    '/api/public/trace/{traceCode}': {
      get: {
        tags: ['YC05/06 - Public Trace & Search'],
        summary: 'Truy xuất công khai 1 lô hàng theo mã QR (không cần đăng nhập, chống spam đếm lượt quét 60s)',
        parameters: [{ name: 'traceCode', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Chi tiết truy xuất' }, 404: { description: 'Không tìm thấy mã lô' } },
      },
    },
    '/api/public/reports': {
      post: {
        tags: ['YC09 - Batch Reports'],
        summary: 'Người tiêu dùng gửi báo cáo nghi vấn lô hàng',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PublicReportInput' } } } },
        responses: { 201: { description: 'Đã tiếp nhận' } },
      },
    },
    '/api/reports': {
      get: { tags: ['YC09 - Batch Reports'], summary: 'Danh sách báo cáo nghi vấn (lọc theo vai trò)', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/reports/{id}': {
      patch: { tags: ['YC09 - Batch Reports'], summary: '[ADMIN/PRODUCER] Cập nhật trạng thái xử lý báo cáo nghi vấn', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
    '/api/analytics/overview': {
      get: {
        tags: ['YC07 - Analytics & Excel'],
        summary: 'Báo cáo thống kê lượt quét, top sản phẩm, phân bố trạng thái lô',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'period', in: 'query', schema: { type: 'string', enum: ['day', 'week', 'month'], default: 'day' } }],
        responses: { 200: { description: 'Dữ liệu thống kê' } },
      },
    },
    '/api/analytics/export.xlsx': {
      get: {
        tags: ['YC07 - Analytics & Excel'],
        summary: 'Xuất file báo cáo Excel (.xlsx) 4 sheet',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'period', in: 'query', schema: { type: 'string', enum: ['day', 'week', 'month'], default: 'day' } }],
        responses: { 200: { description: 'File Excel .xlsx' } },
      },
    },
    '/api/chatbot/status': {
      get: { tags: ['YC08 - Chatbot AI'], summary: 'Kiểm tra trạng thái bật/tắt của Chatbot AI', responses: { 200: { description: '{ enabled, provider }' } } },
    },
    '/api/chatbot/ask': {
      post: {
        tags: ['YC08 - Chatbot AI'],
        summary: 'Đặt câu hỏi cho Chatbot AI (Grounded RAG, không lộ PII)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ChatbotAskInput' } } } },
        responses: { 200: { description: 'Câu trả lời kèm nguồn dữ liệu' }, 503: { description: 'Chatbot đang tạm tắt' } },
      },
    },
    '/api/chatbot/toggle': {
      put: {
        tags: ['YC08 - Chatbot AI'],
        summary: '[ADMIN] Bật hoặc tắt Chatbot AI toàn hệ thống',
        security: [{ bearerAuth: [] }],
        requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['enabled'], properties: { enabled: { type: 'boolean' } } } } } },
        responses: { 200: { description: 'OK' } },
      },
    },
    '/api/chatbot/logs': {
      get: { tags: ['YC08 - Chatbot AI'], summary: '[ADMIN] Xem lịch sử hội thoại Chatbot AI', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
    },
    '/api/chatbot/knowledge': {
      get: { tags: ['YC08 - Chatbot AI'], summary: '[ADMIN] Danh sách kho tri thức Chatbot', security: [{ bearerAuth: [] }], responses: { 200: { description: 'OK' } } },
      post: { tags: ['YC08 - Chatbot AI'], summary: '[ADMIN] Thêm bài tri thức mới', security: [{ bearerAuth: [] }], responses: { 201: { description: 'Created' } } },
    },
    '/api/chatbot/knowledge/{id}': {
      put: { tags: ['YC08 - Chatbot AI'], summary: '[ADMIN] Cập nhật bài tri thức', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
      delete: { tags: ['YC08 - Chatbot AI'], summary: '[ADMIN] Xóa bài tri thức', security: [{ bearerAuth: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: { description: 'OK' } } },
    },
  },
};

module.exports = swaggerSpec;
