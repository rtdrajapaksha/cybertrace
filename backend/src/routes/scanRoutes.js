// /api/scans routes. All need a logged-in user (requireAuth in app.js).
const { Router } = require('express');
const c = require('../controllers/scanController');
const { requireScanId } = require('../utils/validators');

const router = Router();
router.param('id', requireScanId);

router.post('/', c.createScan);
router.get('/', c.listScans);
router.get('/:id', c.getScan);
router.delete('/:id', c.deleteScan);
router.patch('/:id/tips/:tipKey', c.setTip);

module.exports = router;
