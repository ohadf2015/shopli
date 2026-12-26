import { type ReactNode } from 'react';
import { ICONS, type IconName } from './icons';
import css from './mall.module.css';
import { STOCK, SYM } from './scene/stock';
import type { MallProduct } from './store';

export const find = (id: string) => (STOCK as MallProduct[]).find((d) => d.id === id)!;

export const Icon = ({ name, size = 24 }: { name: IconName; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={ICONS[name]} />
  </svg>
);

/** A round button with a picture on it. Its name is read out loud and shows on hover. */
export function Round({
  icon,
  name,
  onClick,
  on,
  className,
}: {
  icon: IconName;
  name: string;
  onClick: () => void;
  on?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={className ? `${css.round} ${className}` : css.round}
      onClick={onClick}
      aria-label={name}
      aria-pressed={on}
      title={name}
    >
      <Icon name={icon} />
    </button>
  );
}

/** The only way out of the mall: a product's own tracked link. */
export function BuyLink({
  item,
  place,
  region,
  className,
  children,
  onClick,
}: {
  item: MallProduct;
  place: string;
  region: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <a
      href={item.buy}
      target="_blank"
      rel="sponsored nofollow noopener"
      className={className}
      onClick={onClick}
      data-cta={`mall_${place}`}
      data-product-id={item.id}
      data-product-title={item.name}
      data-price={item.price.toFixed(2)}
      data-currency={SYM}
      data-category={item.shop}
      data-region={region}
    >
      {children}
    </a>
  );
}

export const Disclosure = () => (
  <p className={css.small}>Shopli earns a commission when you buy through these links, at no extra cost to you.</p>
);

export function Sheet({ title, close, children }: { title?: string; close?: () => void; children: ReactNode }) {
  return (
    <section className={css.sheet} aria-live="polite">
      {title && (
        <div className={css.head}>
          <h2>{title}</h2>
          {close && <Round icon="close" name="Close" onClick={close} className={css.flat} />}
        </div>
      )}
      {children}
    </section>
  );
}
