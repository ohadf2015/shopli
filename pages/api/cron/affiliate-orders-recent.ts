import { RECENT_WINDOW_DAYS } from '../../../lib/affiliate-orders';
import { syncCronHandler } from '../../../lib/affiliate-orders-cron';

/** Hourly: the last few days of orders, so a sale is recorded and reported within the hour it reaches the API. */
export default syncCronHandler(RECENT_WINDOW_DAYS);
