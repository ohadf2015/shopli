import { SYNC_WINDOW_DAYS } from '../../../lib/affiliate-orders';
import { syncCronHandler } from '../../../lib/affiliate-orders-cron';
import { cronRoute } from '../../../lib/cron-lease';

/** Daily: every order in the API's window, so status changes up to settlement are recorded. */
export default cronRoute('affiliate-orders', syncCronHandler(SYNC_WINDOW_DAYS));
