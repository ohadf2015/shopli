import { trackConversion } from '../lib/analytics';
import { getRegion } from '../lib/regions';
import { isMallPageRegion, mallPageCopy, mallPagePath, shopSign, type PicturedShop } from '../lib/mall-page';

/** A look into the 3D mall: the whole row of shops, or the one shop that sells what the page is about. */
export default function MallGlance({ region, placement, shop, className = '' }: { region: string; placement: string; shop?: PicturedShop | null; className?: string }) {
  if (!isMallPageRegion(region)) return null;
  const { lang, direction } = getRegion(region);
  const { glance } = mallPageCopy(lang);
  return (
    <a
      href={mallPagePath(region)}
      dir={direction}
      className={`mall-glance ${className}`}
      data-track={`mall_glance_${placement}`}
      onClick={() => trackConversion('mall_glance_click', { region, placement, shop: shop ?? 'row' })}
    >
      <span className="mall-glance-view" aria-hidden="true">
        {shop ? (
          <img src={`/mall/shop-${shop}.webp`} width={960} height={640} alt="" loading="lazy" decoding="async" />
        ) : (
          <img src="/mall/row.webp" width={1800} height={622} alt="" loading="lazy" decoding="async" className="mall-glance-row" />
        )}
      </span>
      <span className="mall-glance-text">
        <strong>{shop ? glance.shop(shopSign(shop)) : glance.title}</strong>
        <span>{shop ? glance.shopBody : glance.body}</span>
        <span className="mall-glance-cta">{glance.cta}</span>
      </span>
    </a>
  );
}
