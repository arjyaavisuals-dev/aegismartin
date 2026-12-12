"use client";

// Top-left brand block. Layout and type adapted from God's Eye View,
// Copyright (c) 2026 Bilawal Sidhu, MIT License:
// https://github.com/bilawalsidhu/gods-eye-view

import styles from './OsirisBrand.module.css';

// To use your own logo, replace public/aegis-logo.svg (or point this at another file).
const LOGO_SRC = '/aegis-logo.svg';

export default function OsirisBrand() {
  return (
    <div className={styles.brand}>
      <div className={styles.glow} />
      <h1 className={styles.title} aria-label="AEGIS MARTIN">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO_SRC} alt="" className={styles.logo} />
        <span>AEGIS MARTIN</span>
      </h1>
      <p className={styles.subtitle}>Open Source Intelligence</p>
    </div>
  );
}
