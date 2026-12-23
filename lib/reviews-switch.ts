/** Off unless REVIEWS_FETCH=on: the review feed is not part of the affiliate API, so by default it is neither fetched nor shown. */
export const reviewsOn = () => process.env.REVIEWS_FETCH === 'on';
