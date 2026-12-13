class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

const badRequest = (message, code = 'BAD_REQUEST', details) =>
  new AppError(400, code, message, details);

const unauthorized = (message = 'Bạn cần đăng nhập để thực hiện thao tác này.', code = 'UNAUTHORIZED') =>
  new AppError(401, code, message);

const forbidden = (message = 'Bạn không có quyền thực hiện thao tác này.', code = 'FORBIDDEN') =>
  new AppError(403, code, message);

const notFound = (message = 'Không tìm thấy dữ liệu yêu cầu.', code = 'NOT_FOUND') =>
  new AppError(404, code, message);

const conflict = (message = 'Dữ liệu đã tồn tại hoặc xung đột.', code = 'CONFLICT') =>
  new AppError(409, code, message);

const validationError = (message = 'Dữ liệu đầu vào không hợp lệ.', details) =>
  new AppError(422, 'VALIDATION_ERROR', message, details);

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

function errorHandler(err, req, res, _next) {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      success: false,
      message: 'Kích thước ảnh vượt quá giới hạn tối đa 5MB.',
      error: {
        code: 'FILE_TOO_LARGE',
        message: 'Kích thước ảnh vượt quá giới hạn tối đa 5MB.',
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  // SQLite / MySQL unique constraint errors
  const msg = String(err?.message || '');
  if (msg.includes('UNIQUE constraint failed') || err?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      message: 'Dữ liệu bị trùng lặp (giá trị duy nhất đã tồn tại).',
      error: {
        code: 'DUPLICATE_ENTRY',
        message: 'Dữ liệu bị trùng lặp (giá trị duy nhất đã tồn tại).',
      },
    });
  }

  if (msg.includes('FOREIGN KEY constraint failed') || err?.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      success: false,
      message: 'Tham chiếu dữ liệu không hợp lệ hoặc đang được sử dụng ở bảng khác.',
      error: {
        code: 'FOREIGN_KEY_ERROR',
        message: 'Tham chiếu dữ liệu không hợp lệ hoặc đang được sử dụng ở bảng khác.',
      },
    });
  }

  // Never expose stack trace or internal error details to clients
  if (process.env.NODE_ENV !== 'test') {
    console.error('[ERROR]', err);
  }

  return res.status(500).json({
    success: false,
    message: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
    },
  });
}

module.exports = {
  AppError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  validationError,
  asyncHandler,
  errorHandler,
};
