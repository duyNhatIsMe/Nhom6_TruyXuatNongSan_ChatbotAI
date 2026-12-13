const { validationError } = require('./errors');

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const flattened = result.error.flatten();
      const firstFieldError = Object.values(flattened.fieldErrors).flat()[0];
      const firstFormError = flattened.formErrors[0];
      const message = firstFieldError || firstFormError || 'Dữ liệu đầu vào không hợp lệ.';
      return next(validationError(message, flattened));
    }
    req[source] = result.data;
    return next();
  };
}

function parsePagination(query = {}, defaults = { page: 1, pageSize: 20, maxPageSize: 100 }) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || defaults.page);
  const rawSize = Number.parseInt(query.pageSize || query.limit, 10) || defaults.pageSize;
  const pageSize = Math.min(defaults.maxPageSize, Math.max(1, rawSize));
  const offset = (page - 1) * pageSize;
  return { page, pageSize, offset };
}

function buildPaginationMeta(page, pageSize, totalItems) {
  return {
    page,
    pageSize,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
  };
}

module.exports = {
  validate,
  parsePagination,
  buildPaginationMeta,
};
