'use client';

import { memo } from 'react';
import dynamic from 'next/dynamic';
import type { FolderFloatItem } from '@/components/ui/FolderFloat';

const FolderFloat = dynamic(() => import('@/components/ui/FolderFloat'), { ssr: false });

const WALLET_CURRENCIES: FolderFloatItem[] = [
  { label: '500 INR', value: 'INR', image: '/images/currency/inr-500.jpg', alt: 'Indian 500 Rupee note' },
  { label: '1 USD', value: 'USD', image: '/images/currency/usd-1.jpg', alt: 'US 1 Dollar bill' },
  { label: '100 CNY', value: 'CNY', image: '/images/currency/cny-100.jpg', alt: 'Chinese 100 Yuan note' },
  { label: '100 EUR', value: 'EUR', image: '/images/currency/eur-100.jpg', alt: 'Euro 100 note' }
];

export const InvestorWalletSection = memo(function InvestorWalletSection({
  open,
  onOpenChange,
}: {
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
}) {
  return (
    <FolderFloat
      variant="wallet"
      items={WALLET_CURRENCIES}
      label="E-Summit '27 Wallet"
      sublabel="4 currencies"
      frontLogoSrc="/assets/images/esummit-logo-new.png"
      frontLogoAlt="E-Summit '27"
      trigger={open !== undefined ? 'click' : 'hover'}
      open={open}
      onOpenChange={onOpenChange}
      closeOnSelect={false}
      physics
      drift={0.55}
      folderColor="#0b0909"
      frontColor="#161313"
      paperColor="#ffd678"
      labelColor="#ffffff"
      width={268}
      height={192}
      radius={10}
      flapAngle={26}
      restAngle={0}
      openDuration={520}
      openDelay={160}
      stagger={55}
      spread={195}
      lift={34}
      tilt={10}
    />
  );
});
