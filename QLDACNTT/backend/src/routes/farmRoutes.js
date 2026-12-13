const express = require('express');
const { z } = require('zod');
const farmController = require('../controllers/farmController');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../utils/validators');
const { asyncHandler } = require('../utils/errors');

const router = express.Router();

const nullableNumber = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
  z.number().nonnegative().nullable().optional()
);

const createFarmSchema = z.object({
  owner_id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2, 'Tên nông trại tối thiểu 2 ký tự').max(200),
  address: z.string().trim().min(3, 'Địa chỉ tối thiểu 3 ký tự').max(300),
  province: z.string().trim().min(2, 'Vui lòng nhập tỉnh/thành phố').max(100),
  area_hectares: nullableNumber,
  certification: z.string().trim().max(200).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  image_url: z.string().trim().max(500).optional().nullable(),
});

const updateFarmSchema = createFarmSchema.partial();

router.use(authenticate, authorize('ADMIN', 'PRODUCER'));

router.get('/', asyncHandler(farmController.listFarms));
router.post('/', validate(createFarmSchema), asyncHandler(farmController.createFarm));
router.get('/:id', asyncHandler(farmController.getFarmById));
router.put('/:id', validate(updateFarmSchema), asyncHandler(farmController.updateFarm));
router.delete('/:id', asyncHandler(farmController.deleteFarm));

module.exports = router;
