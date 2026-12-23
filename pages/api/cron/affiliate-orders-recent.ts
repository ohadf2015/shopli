import { RECENT_WINDOW_DAYS } from '../../../lib/affiliate-orders';
import { syncCronHandler } from '../../../lib/affiliate-orders-cron';
import { cronRoute } from '../../../lib/cron-lease';

/** Hourly: the last few days of orders, so a sale is recorded and reported within the hour it reaches the API. */
export default cronRoute('affiliate-orders-recent', syncCronHandler(RECENT_WINDOW_DAYS));
