import styles from "./EdcBrand.module.css";

export function EdcBrand() {
  return (
    <div className={styles.brand}>
      {/* The homepage samples this local image for its particle animation. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/edc-logo.webp"
        width={256}
        height={252}
        alt=""
        fetchPriority="high"
        draggable={false}
      />
      <span>
        <strong>Entrepreneurship Development Cell</strong>
        <small>BIT Mesra</small>
      </span>
    </div>
  );
}
