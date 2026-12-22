import React from "react";

export function SubpageBackground() {
  return (
    <div className="subpage-bg" aria-hidden="true">
      <div className="subpage-bg__stage">
        <img className="subpage-bg__base" src="/assets/images/bg/base.webp" alt="" />
        <img className="subpage-bg__card subpage-bg__card--tl" src="/assets/images/bg/card-tl.webp" alt="" />
        <img className="subpage-bg__card subpage-bg__card--br" src="/assets/images/bg/card-br.webp" alt="" />
        <img className="subpage-bg__coin subpage-bg__coin--1" src="/assets/images/bg/coin-1.webp" alt="" />
        <img className="subpage-bg__coin subpage-bg__coin--2" src="/assets/images/bg/coin-2.webp" alt="" />
        <img className="subpage-bg__coin subpage-bg__coin--3" src="/assets/images/bg/coin-3.webp" alt="" />
        <img className="subpage-bg__coin subpage-bg__coin--4" src="/assets/images/bg/coin-4.webp" alt="" />
      </div>
    </div>
  );
}
