const express = require('express');
const { z } = require('zod');
const productController = require('../controllers/productController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const createProductSchema = z.object({
  farm_id: z.coerce.number().int().positive('Vui lòng chọn nông trại'),
  name: z.string().trim().min(2, 'Tên sản phẩm tối thiểu 2 ký tự').max(200),
  variety: z.string().trim().max(150).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  storage_guide: z.string().trim().max(2000).optional().nullable(),
  usage_guide: z.string().trim().max(2000).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
});

const updateProductSchema = createProductSchema.partial();

router.use(authenticate, authorize('ADMIN', 'PRODUCER'));

router.get('/', asyncHandler(productController.listProducts));
router.post('/', validate(createProductSchema), asyncHandler(productController.createProduct));
router.get('/:id', asyncHandler(productController.getProductById));
router.put('/:id', validate(updateProductSchema), asyncHandler(productController.updateProduct));
router.delete('/:id', asyncHandler(productController.deleteProduct));

module.exports = router;
